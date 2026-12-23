// Package backup copies a sandbox's disk to a bucket, one block at a time.
package backup

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/klauspost/compress/zstd"
	"gocloud.dev/blob"
	"gocloud.dev/gcerrors"
	"golang.org/x/sync/errgroup"
)

const (
	// BlockBytes is how much of the disk one block holds.
	BlockBytes = 4 << 20
	// transfers is how many blocks are read or written at once.
	transfers = 4
	// diskMode keeps a restored disk to the host.
	diskMode = 0o600
	// Zstd names the compression of every block.
	Zstd = "zstd"
	// Kept is how many backups of a sandbox stay in the bucket.
	Kept         = 3
	manifestsDir = "manifests/"
	blocksDir    = "blocks/"
	manifestExt  = ".json"
	manifestSep  = "-"
)

// Manifest lists a disk's blocks by SHA-256. A block of zeros has no name.
type Manifest struct {
	DiskBytes   int64    `json:"diskBytes"`
	BlockBytes  int64    `json:"blockBytes"`
	Compression string   `json:"compression"`
	Blocks      []string `json:"blocks"`
}

// Stats is what one Save did.
type Stats struct {
	DiskBytes int64
	// Uploaded counts the Blocks the bucket lacked.
	Blocks, Uploaded int
	UploadedBytes    int64
}

// ErrNone is a sandbox with no backup.
var ErrNone = errors.New("the sandbox has no backup")

// ErrSuperseded is a disk whose sandbox a later start has backed up since.
var ErrSuperseded = errors.New("a later start of the sandbox has a backup")

// Prefix is where a sandbox's backups live. Sandboxes never share blocks.
func Prefix(tenantID, sandboxID string) string {
	return path.Join("sandboxes", tenantID, sandboxID) + "/"
}

// manifestKey names a manifest by its start, then by when it was taken, so
// names sort by age and no earlier start's backup outranks a later one's.
func manifestKey(prefix string, placedMs int64, taken time.Time) string {
	return fmt.Sprintf("%s%s%013d%s%013d%s", prefix, manifestsDir, placedMs, manifestSep, taken.UnixMilli(), manifestExt)
}

var zeros [BlockBytes]byte

// Save uploads the blocks the bucket lacks, then a new manifest, and keeps
// the newest Kept backups. placedMs is the start the disk ran under: once a
// later start has a backup, Save writes nothing and returns ErrSuperseded.
func Save(ctx context.Context, b *blob.Bucket, prefix, file string, placedMs int64) (Stats, error) {
	if err := superseded(ctx, b, prefix, placedMs); err != nil {
		return Stats{}, err
	}
	have, err := list(ctx, b, prefix+blocksDir)
	if err != nil {
		return Stats{}, err
	}
	f, err := os.Open(file) //nolint:gosec // the host names its own disks
	if err != nil {
		return Stats{}, err
	}
	defer func() { _ = f.Close() }()
	enc, err := zstd.NewWriter(nil)
	if err != nil {
		return Stats{}, err
	}
	defer func() { _ = enc.Close() }()

	m := Manifest{BlockBytes: BlockBytes, Compression: Zstd}
	var stats Stats
	used := make(map[string]bool)
	g, gctx := errgroup.WithContext(ctx)
	g.SetLimit(transfers)
	buf := make([]byte, BlockBytes)
	for gctx.Err() == nil {
		n, err := io.ReadFull(f, buf)
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil && !errors.Is(err, io.ErrUnexpectedEOF) {
			_ = g.Wait()
			return Stats{}, fmt.Errorf("read disk: %w", err)
		}
		m.DiskBytes += int64(n)
		if bytes.Equal(buf[:n], zeros[:n]) {
			m.Blocks = append(m.Blocks, "")
			continue
		}
		sum := sha256.Sum256(buf[:n])
		name := hex.EncodeToString(sum[:])
		m.Blocks = append(m.Blocks, name)
		if used[name] {
			continue
		}
		used[name] = true
		stats.Blocks++
		if have[name] {
			continue
		}
		stats.Uploaded++
		stats.UploadedBytes += int64(n)
		block := bytes.Clone(buf[:n])
		g.Go(func() error {
			if err := b.WriteAll(gctx, prefix+blocksDir+name, enc.EncodeAll(block, nil), nil); err != nil {
				return fmt.Errorf("write block: %w", err)
			}
			return nil
		})
	}
	if err := g.Wait(); err != nil {
		return Stats{}, err
	}
	if err := ctx.Err(); err != nil {
		return Stats{}, err
	}
	stats.DiskBytes = m.DiskBytes
	data, err := json.Marshal(m)
	if err != nil {
		return Stats{}, err
	}
	key := manifestKey(prefix, placedMs, time.Now())
	if err := b.WriteAll(ctx, key, data, &blob.WriterOptions{ContentType: "application/json"}); err != nil {
		return Stats{}, fmt.Errorf("write manifest: %w", err)
	}
	// Pruning is best effort: the next Save does what this one could not.
	_ = prune(ctx, b, prefix, key, have)
	return stats, nil
}

// superseded is ErrSuperseded once a start later than placedMs has a backup under prefix.
func superseded(ctx context.Context, b *blob.Bucket, prefix string, placedMs int64) error {
	keys, err := manifests(ctx, b, prefix)
	if err != nil {
		return err
	}
	if len(keys) > 0 && placed(keys[0]) > placedMs {
		return ErrSuperseded
	}
	return nil
}

// prune deletes all but the newest Kept manifests, then the blocks of have
// that none of them names. It does nothing unless own is the newest.
func prune(ctx context.Context, b *blob.Bucket, prefix, own string, have map[string]bool) error {
	keys, err := manifests(ctx, b, prefix)
	if err != nil {
		return err
	}
	// A later start is saving, and may name blocks no manifest holds yet.
	if len(keys) == 0 || keys[0] != own {
		return nil
	}
	used := make(map[string]bool)
	for i, key := range keys {
		if i >= Kept {
			if err := b.Delete(ctx, key); err != nil && !notFound(err) {
				return err
			}
			continue
		}
		m, err := read(ctx, b, key)
		if err != nil {
			return err
		}
		for _, name := range m.Blocks {
			used[name] = true
		}
	}
	for name := range have {
		if !used[name] {
			if err := b.Delete(ctx, prefix+blocksDir+name); err != nil && !notFound(err) {
				return err
			}
		}
	}
	return nil
}

// Latest is when the sandbox's newest backup was taken, or ErrNone.
func Latest(ctx context.Context, b *blob.Bucket, prefix string) (time.Time, error) {
	keys, err := manifests(ctx, b, prefix)
	if err != nil {
		return time.Time{}, err
	}
	if len(keys) == 0 {
		return time.Time{}, ErrNone
	}
	return taken(keys[0]), nil
}

// Restore writes the newest backup that is whole to file, and returns when it was taken.
func Restore(ctx context.Context, b *blob.Bucket, prefix, file string) (time.Time, error) {
	keys, err := manifests(ctx, b, prefix)
	if err != nil {
		return time.Time{}, err
	}
	failed := ErrNone
	for _, key := range keys {
		if failed = restore(ctx, b, prefix, key, file); failed == nil {
			return taken(key), nil
		}
		// Only a damaged backup gives way to an older one. Any other failure may pass.
		if !errors.Is(failed, errDamaged) {
			break
		}
	}
	return time.Time{}, failed
}

// errDamaged is a backup with a part missing or not as it was written.
var errDamaged = errors.New("backup is damaged")

// damaged marks err as damage when the object it read is not in the bucket.
func damaged(err error) error {
	if notFound(err) {
		return fmt.Errorf("%w: %w", errDamaged, err)
	}
	return err
}

// restore writes the backup at key to file, checking every block against its name.
func restore(ctx context.Context, b *blob.Bucket, prefix, key, file string) error {
	m, err := read(ctx, b, key)
	if err != nil {
		return damaged(err)
	}
	if m.Compression != Zstd || m.BlockBytes <= 0 {
		return fmt.Errorf("%w: %s is in a format this host cannot read", errDamaged, key)
	}
	dec, err := zstd.NewReader(nil)
	if err != nil {
		return err
	}
	defer dec.Close()
	// A dot file, which the driver drops at startup if a restore died.
	tmp := filepath.Join(filepath.Dir(file), "."+filepath.Base(file)+".restore")
	f, err := os.OpenFile(tmp, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, diskMode) //nolint:gosec // the host names its own disks
	if err != nil {
		return err
	}
	defer func() {
		_ = f.Close()
		_ = os.Remove(tmp)
	}()
	// Blocks of zeros stay holes in the file.
	if err := f.Truncate(m.DiskBytes); err != nil {
		return err
	}
	g, gctx := errgroup.WithContext(ctx)
	g.SetLimit(transfers)
	for i, name := range m.Blocks {
		if name == "" {
			continue
		}
		offset := int64(i) * m.BlockBytes
		size := min(m.BlockBytes, m.DiskBytes-offset)
		g.Go(func() error {
			packed, err := b.ReadAll(gctx, prefix+blocksDir+name)
			if err != nil {
				return damaged(fmt.Errorf("read block: %w", err))
			}
			block, err := dec.DecodeAll(packed, nil)
			if err != nil {
				return fmt.Errorf("%w: unpack block %s: %w", errDamaged, name, err)
			}
			if sum := sha256.Sum256(block); hex.EncodeToString(sum[:]) != name || int64(len(block)) != size {
				return fmt.Errorf("%w: block %s of %s", errDamaged, name, key)
			}
			_, err = f.WriteAt(block, offset)
			return err
		})
	}
	if err := g.Wait(); err != nil {
		return err
	}
	if err := f.Sync(); err != nil {
		return err
	}
	return os.Rename(tmp, file)
}

// Remove deletes every backup under prefix, manifests first.
func Remove(ctx context.Context, b *blob.Bucket, prefix string) error {
	for _, dir := range []string{manifestsDir, blocksDir} {
		names, err := list(ctx, b, prefix+dir)
		if err != nil {
			return err
		}
		g, gctx := errgroup.WithContext(ctx)
		g.SetLimit(transfers)
		for name := range names {
			g.Go(func() error {
				if err := b.Delete(gctx, prefix+dir+name); err != nil && !notFound(err) {
					return err
				}
				return nil
			})
		}
		if err := g.Wait(); err != nil {
			return err
		}
	}
	return nil
}

// manifests is the keys of the backups under prefix, newest first.
func manifests(ctx context.Context, b *blob.Bucket, prefix string) ([]string, error) {
	names, err := list(ctx, b, prefix+manifestsDir)
	if err != nil {
		return nil, err
	}
	keys := make([]string, 0, len(names))
	for name := range names {
		keys = append(keys, prefix+manifestsDir+name)
	}
	slices.Sort(keys)
	slices.Reverse(keys)
	return keys, nil
}

// stamps is the start of the manifest at key and when it was written, from its name.
func stamps(key string) (placedMs, takenMs int64) {
	first, second, _ := strings.Cut(strings.TrimSuffix(path.Base(key), manifestExt), manifestSep)
	placedMs, _ = strconv.ParseInt(first, 10, 64)
	takenMs, _ = strconv.ParseInt(second, 10, 64)
	return placedMs, takenMs
}

func placed(key string) int64 {
	placedMs, _ := stamps(key)
	return placedMs
}

func taken(key string) time.Time {
	_, takenMs := stamps(key)
	return time.UnixMilli(takenMs)
}

func read(ctx context.Context, b *blob.Bucket, key string) (*Manifest, error) {
	data, err := b.ReadAll(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("read manifest: %w", err)
	}
	m := &Manifest{}
	if err := json.Unmarshal(data, m); err != nil {
		return nil, fmt.Errorf("%w: manifest %s: %w", errDamaged, key, err)
	}
	return m, nil
}

func notFound(err error) bool { return gcerrors.Code(err) == gcerrors.NotFound }

// list is the names of the objects under dir.
func list(ctx context.Context, b *blob.Bucket, dir string) (map[string]bool, error) {
	names := make(map[string]bool)
	it := b.List(&blob.ListOptions{Prefix: dir})
	for {
		obj, err := it.Next(ctx)
		if errors.Is(err, io.EOF) {
			return names, nil
		}
		if err != nil {
			return nil, fmt.Errorf("list backup: %w", err)
		}
		names[strings.TrimPrefix(obj.Key, dir)] = true
	}
}
