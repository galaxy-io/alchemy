package supervisor

import (
	"bufio"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"hash"
	"io"
	"os"
	"os/exec"
	"regexp"
	"strconv"
	"sync/atomic"

	"connectrpc.com/connect"
	"github.com/klauspost/compress/zstd"

	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
	"github.com/galaxy-io/alchemy/internal/guestfs"
)

// ModeBuild is ModeArg's value for a build.
const ModeBuild = "build"

const (
	// blockBytes is the output filesystem's block size.
	blockBytes = 4096
	// spareInodes are inodes beyond the extract limit, for what the build adds.
	spareInodes = 1024
	// zstdMaxWindow bounds the memory one zstd archive may ask for.
	zstdMaxWindow = 128 << 20
	bytesPerMiB   = 1 << 20
)

var (
	gzipMagic = []byte{0x1f, 0x8b}
	zstdMagic = []byte{0x28, 0xb5, 0x2f, 0xfd}
	// zstdSkippable ends a skippable frame's magic, 0x184d2a5? in little endian.
	zstdSkippable = []byte{0x2a, 0x4d, 0x18}
	// minSize is resize2fs -P's estimate, in blocks.
	minSize = regexp.MustCompile(`minimum size of the filesystem: (\d+)`)
)

// Builder serves BuilderService in a guest booted to build one drive. The
// archives it reads are untrusted, which is why it runs in a microVM.
type Builder struct {
	// Input holds the archives, Output becomes the filesystem.
	Input, Output string
	// Dir is where Output is mounted while it is filled.
	Dir string
	// Self is the supervisor binary a root filesystem gets.
	Self string
	used atomic.Bool
}

// Build fills the output drive from req's archives and fits it to them.
func (b *Builder) Build(ctx context.Context, req *connect.Request[supervisorv1.BuildRequest]) (*connect.Response[supervisorv1.BuildResponse], error) {
	if b.Output == "" {
		return nil, connect.NewError(connect.CodeUnimplemented, errors.New("builds run in a microVM only"))
	}
	if !b.used.CompareAndSwap(false, true) {
		return nil, connect.NewError(connect.CodeFailedPrecondition, errors.New("a build guest builds one drive"))
	}
	var limits guestfs.Limits
	var rootfs bool
	switch req.Msg.GetKind() {
	case supervisorv1.BuildRequest_KIND_ROOTFS:
		limits, rootfs = guestfs.RootfsLimits, true
	case supervisorv1.BuildRequest_KIND_LAYERS:
		limits = guestfs.LayersLimits
	default:
		return nil, connect.NewError(connect.CodeInvalidArgument, fmt.Errorf("unknown kind %v", req.Msg.GetKind()))
	}
	size, err := b.build(ctx, req.Msg, limits, rootfs)
	if err != nil {
		return nil, connect.NewError(connect.CodeInternal, err)
	}
	return connect.NewResponse(&supervisorv1.BuildResponse{SizeBytes: size}), nil
}

func (b *Builder) build(ctx context.Context, req *supervisorv1.BuildRequest, limits guestfs.Limits, rootfs bool) (int64, error) {
	in, err := os.Open(b.Input)
	if err != nil {
		return 0, err
	}
	defer func() { _ = in.Close() }()
	archives := make([]*archive, len(req.GetLayers()))
	streams := make([]io.Reader, len(archives))
	for i, l := range req.GetLayers() {
		archives[i] = &archive{raw: io.NewSectionReader(in, l.GetOffset(), l.GetSize()), digest: l.GetSha256()}
		streams[i] = archives[i]
	}
	defer func() {
		for _, a := range archives {
			a.close()
		}
	}()

	if err := run(ctx, "mke2fs", "-q", "-F", "-t", "ext4", "-b", strconv.Itoa(blockBytes), "-m", "0",
		"-N", strconv.FormatInt(limits.Entries+spareInodes, 10), "-E", "root_owner=0:0", b.Output); err != nil {
		return 0, err
	}
	if err := os.MkdirAll(b.Dir, 0o755); err != nil { //nolint:gosec // a mount point
		return 0, err
	}
	if err := mountDrive(b.Output, b.Dir); err != nil {
		return 0, fmt.Errorf("mount %s: %w", b.Output, err)
	}
	err = guestfs.Extract(ctx, b.Dir, limits, rootfs, streams...)
	if err == nil && rootfs {
		err = guestfs.InstallSupervisor(b.Dir, b.Self, FunctionUser, FunctionUID)
	} else if err == nil {
		err = guestfs.CheckLayers(b.Dir)
	}
	if uerr := unmountDrive(b.Dir); err == nil && uerr != nil {
		err = fmt.Errorf("unmount %s: %w", b.Output, uerr)
	}
	if err != nil {
		return 0, err
	}
	return shrink(ctx, b.Output, req.GetSlackMib())
}

// shrink fits the filesystem on dev to its files plus slack MiB and returns
// its size in bytes.
func shrink(ctx context.Context, dev string, slack int64) (int64, error) {
	// e2fsck exits 1 after fixing something, which is fine for a new filesystem.
	if err := run(ctx, "e2fsck", "-f", "-p", dev); err != nil {
		var exit *exec.ExitError
		if !errors.As(err, &exit) || exit.ExitCode() != 1 {
			return 0, err
		}
	}
	out, err := exec.CommandContext(ctx, "resize2fs", "-P", dev).CombinedOutput() //nolint:gosec // the build's own drive
	if err != nil {
		return 0, fmt.Errorf("resize2fs -P: %w: %s", err, bytes.TrimSpace(out))
	}
	m := minSize.FindSubmatch(out)
	if m == nil {
		return 0, fmt.Errorf("resize2fs -P: no estimate in %q", bytes.TrimSpace(out))
	}
	blocks, err := strconv.ParseInt(string(m[1]), 10, 64)
	if err != nil {
		return 0, err
	}
	mib := (blocks*blockBytes+bytesPerMiB-1)/bytesPerMiB + slack
	if err := run(ctx, "resize2fs", dev, strconv.FormatInt(mib, 10)+"M"); err != nil {
		return 0, err
	}
	return mib * bytesPerMiB, nil
}

func run(ctx context.Context, name string, args ...string) error {
	if out, err := exec.CommandContext(ctx, name, args...).CombinedOutput(); err != nil { //nolint:gosec // e2fsprogs on the build's own drive
		return fmt.Errorf("%s: %w: %s", name, err, bytes.TrimSpace(out))
	}
	return nil
}

// archive reads one layer from the input drive, decompressed, opened on
// first read. Once the archive ends, Verify checks its digest.
type archive struct {
	raw    io.Reader
	digest string
	sum    hash.Hash
	body   *bufio.Reader // raw, through sum
	tar    io.Reader     // body, decompressed
	zstd   *zstd.Decoder
}

func (a *archive) Read(p []byte) (int, error) {
	if a.tar == nil {
		if err := a.open(); err != nil {
			return 0, err
		}
	}
	return a.tar.Read(p)
}

func (a *archive) open() error {
	a.sum = sha256.New()
	a.body = bufio.NewReader(io.TeeReader(a.raw, a.sum))
	a.tar = a.body
	magic, _ := a.body.Peek(len(zstdMagic))
	switch {
	case bytes.HasPrefix(magic, gzipMagic):
		gz, err := gzip.NewReader(a.body)
		if err != nil {
			return fmt.Errorf("layer %s: %w", a.digest, err)
		}
		a.tar = gz
	case isZstd(magic):
		zr, err := zstd.NewReader(a.body, zstd.WithDecoderConcurrency(1), zstd.WithDecoderLowmem(true), zstd.WithDecoderMaxWindow(zstdMaxWindow))
		if err != nil {
			return fmt.Errorf("layer %s: %w", a.digest, err)
		}
		a.tar, a.zstd = zr, zr
	}
	return nil
}

// Verify reads the rest of the raw archive, without decompressing it, and
// checks its digest.
func (a *archive) Verify() error {
	if a.body == nil {
		return fmt.Errorf("layer %s was never read", a.digest)
	}
	// The layer is extracted, so its decoder's memory goes now, not after the build.
	a.close()
	if _, err := io.Copy(io.Discard, a.body); err != nil {
		return fmt.Errorf("read layer %s: %w", a.digest, err)
	}
	if got := hex.EncodeToString(a.sum.Sum(nil)); got != a.digest {
		return fmt.Errorf("layer %s: content has digest %s", a.digest, got)
	}
	return nil
}

// isZstd reports whether magic starts a zstd frame or a skippable one.
func isZstd(magic []byte) bool {
	const skippableNibble, nibbleMask = 0x50, 0xf0
	return bytes.HasPrefix(magic, zstdMagic) ||
		len(magic) == len(zstdMagic) && magic[0]&nibbleMask == skippableNibble && bytes.Equal(magic[1:], zstdSkippable)
}

func (a *archive) close() {
	if a.zstd != nil {
		a.zstd.Close()
		a.zstd = nil
	}
}
