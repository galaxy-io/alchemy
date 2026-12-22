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
	"strings"

	"github.com/klauspost/compress/zstd"
	"gocloud.dev/blob"
	"gocloud.dev/gcerrors"
	"golang.org/x/sync/errgroup"
)

const (
	// BlockBytes is how much of the disk one block holds.
	BlockBytes = 4 << 20
	// uploads is how many blocks are compressed and written at once.
	uploads = 4
	// Zstd names the compression of every block.
	Zstd         = "zstd"
	manifestName = "manifest.json"
	blocksDir    = "blocks/"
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

// Prefix is where a sandbox's backup lives. Sandboxes never share blocks.
func Prefix(tenantID, sandboxID string) string {
	return path.Join("sandboxes", tenantID, sandboxID) + "/"
}

var zeros [BlockBytes]byte

// Save uploads the blocks the bucket lacks, then the manifest, so a Save that ends early keeps the last backup.
func Save(ctx context.Context, b *blob.Bucket, prefix, file string) (Stats, error) {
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
	g.SetLimit(uploads)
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
	if err := b.WriteAll(ctx, prefix+manifestName, data, &blob.WriterOptions{ContentType: "application/json"}); err != nil {
		return Stats{}, fmt.Errorf("write manifest: %w", err)
	}
	for name := range have {
		if !used[name] {
			// The next Save removes a block this leaves behind.
			_ = b.Delete(ctx, prefix+blocksDir+name)
		}
	}
	return stats, nil
}

// Remove deletes the backup under prefix, manifest first.
func Remove(ctx context.Context, b *blob.Bucket, prefix string) error {
	if err := b.Delete(ctx, prefix+manifestName); err != nil && !notFound(err) {
		return err
	}
	blocks, err := list(ctx, b, prefix+blocksDir)
	if err != nil {
		return err
	}
	for name := range blocks {
		if err := b.Delete(ctx, prefix+blocksDir+name); err != nil && !notFound(err) {
			return err
		}
	}
	return nil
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
