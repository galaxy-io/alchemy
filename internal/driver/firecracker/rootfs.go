package firecracker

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
	"maps"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"

	"github.com/google/go-containerregistry/pkg/authn"
	"github.com/google/go-containerregistry/pkg/name"
	v1 "github.com/google/go-containerregistry/pkg/v1"
	"github.com/google/go-containerregistry/pkg/v1/mutate"
	"github.com/google/go-containerregistry/pkg/v1/remote"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	"github.com/galaxy-io/alchemy/internal/driver"
	"github.com/galaxy-io/alchemy/internal/supervisor"
)

// guestDirs are the directories every rootfs has for init: the mount points
// it mounts over and the supervisor's directory.
var guestDirs = []string{"dev", "proc", "sys", "tmp", "run", "sbin"}

// supervisorPath is where the supervisor lives inside every rootfs; the
// kernel is told to start it as init.
const supervisorPath = "/sbin/supervisor"

// Build resolves the image in its registry and makes two read-only drives
// for it: the image flattened into an ext4 root filesystem with the
// supervisor inside, cached by the image digest and shared by every version
// on that image, and, when there are layers, a second ext4 holding the
// layers alone, cached by their digests. The guest overlays the second on
// the first. No container daemon is involved; Firecracker only sees the
// ext4 files.
func (d *Driver) Build(ctx context.Context, spec *functionsv1.FunctionSpec, resources *functionsv1.Resources, layers []driver.Layer) (*driver.Artifact, error) {
	layered, img, conf, err := d.resolve(ctx, spec.GetImage())
	if err != nil {
		return nil, err
	}
	argv := spec.GetCommand()
	if len(argv) == 0 {
		argv = append(append([]string{}, conf.Entrypoint...), conf.Cmd...)
	}
	if len(argv) == 0 {
		return nil, errors.New("image has no Entrypoint or Cmd and spec.command is empty")
	}
	env := img.Env
	maps.Copy(env, spec.GetEnv())
	digest := img.Digest
	rootfs := d.rootfsPath(digest)
	if err := d.ensureRootfs(ctx, layered, img); err != nil {
		return nil, err
	}
	layerDigests := make([]string, len(layers))
	for i, l := range layers {
		layerDigests[i] = l.SHA256
	}
	drive := d.layersPath(layerDigests)
	if drive != "" {
		if _, err := os.Stat(drive); err != nil {
			if err := d.buildLayers(ctx, layers, drive); err != nil {
				return nil, fmt.Errorf("build layers: %w", err)
			}
		}
	}

	// Only an image the operator runs may choose its user, such as root.
	var user string
	if d.trusted(spec.GetImage()) {
		user = conf.User
	}
	return &driver.Artifact{
		Image:       rootfs,
		Digest:      digest,
		Layers:      layerDigests,
		RootfsBytes: fileSize(rootfs) + fileSize(drive),
		Argv:        argv,
		Env:         env,
		WorkingDir:  conf.WorkingDir,
		User:        user,
		Protocol:    driver.SupervisorProtocol(spec.GetProtocol()),
		VCPUs:       resources.GetVcpus(),
		MemoryMiB:   resources.GetMemoryMib(),
	}, nil
}

// Image resolves ref and builds its root filesystem, command or not.
func (d *Driver) Image(ctx context.Context, ref string) (*driver.Image, error) {
	layered, img, _, err := d.resolve(ctx, ref)
	if err != nil {
		return nil, err
	}
	if err := d.ensureRootfs(ctx, layered, img); err != nil {
		return nil, err
	}
	return img, nil
}

// ensureRootfs builds img's root filesystem unless this host has it.
func (d *Driver) ensureRootfs(ctx context.Context, layered v1.Image, img *driver.Image) error {
	rootfs := d.rootfsPath(img.Digest)
	if _, err := os.Stat(rootfs); err != nil {
		if err := d.buildRootfs(ctx, layered, rootfs); err != nil {
			return fmt.Errorf("build rootfs: %w", err)
		}
	}
	img.RootfsBytes = fileSize(rootfs)
	return nil
}

// resolve finds the image in its registry, with its digest and config.
func (d *Driver) resolve(ctx context.Context, image string) (v1.Image, *driver.Image, *v1.Config, error) {
	ref, err := name.ParseReference(image)
	if err != nil {
		return nil, nil, nil, fmt.Errorf("image %q: %w", image, err)
	}
	if reg := ref.Context().RegistryStr(); !registryAllowed(d.cfg.RegistryAllow, reg) {
		return nil, nil, nil, fmt.Errorf("image %q: registry %s is not in REGISTRY_ALLOW", image, reg)
	}
	// The guest runs on this host's CPU, so a multi-arch image resolves to
	// this host's architecture.
	opts := []remote.Option{remote.WithContext(ctx), remote.WithPlatform(v1.Platform{OS: "linux", Architecture: runtime.GOARCH})}
	if d.trusted(image) {
		opts = append(opts, remote.WithAuthFromKeychain(d.cfg.Keychain))
	} else {
		opts = append(opts, remote.WithAuth(authn.Anonymous), remote.WithTransport(d.public))
	}
	desc, err := remote.Get(ref, opts...)
	if err != nil {
		return nil, nil, nil, fmt.Errorf("resolve %s: %w", ref, err)
	}
	img, err := desc.Image()
	if err != nil {
		return nil, nil, nil, fmt.Errorf("resolve %s: %w", ref, err)
	}
	cfg, err := img.ConfigFile()
	if err != nil {
		return nil, nil, nil, fmt.Errorf("read %s config: %w", ref, err)
	}
	conf := cfg.Config
	env := make(map[string]string, len(conf.Env))
	for _, kv := range conf.Env {
		k, v, _ := strings.Cut(kv, "=")
		env[k] = v
	}
	// The digest the reference resolved to (the index for a multi-arch
	// image): pulling repo@digest later gets the same image back.
	return img, &driver.Image{Digest: desc.Digest.String(), Env: env, WorkingDir: conf.WorkingDir}, &conf, nil
}

// trusted reports whether image is under REGISTRY_TRUSTED.
func (d *Driver) trusted(image string) bool {
	ref, err := name.ParseReference(image)
	return err == nil && registryTrusted(d.cfg.RegistryTrusted, ref.Context().Name())
}

// rootfsPath is where the root filesystem for an image digest, with this
// driver's supervisor in it, is cached on this host. Acquire finds the
// drives here rather than through Artifact.Image: the artifact is stored by
// the server and handed to every host, so a path one host wrote means
// nothing on another, or on the same host after its data dir moves.
func (d *Driver) rootfsPath(digest string) string {
	return filepath.Join(d.rootfsDir(), strings.ReplaceAll(digest, ":", "-")+"."+d.supervisorID+".ext4")
}

// dropStaleRootfs removes root filesystems built with another supervisor.
func (d *Driver) dropStaleRootfs() error {
	entries, err := os.ReadDir(d.rootfsDir())
	if err != nil {
		return err
	}
	for _, e := range entries {
		if strings.HasSuffix(e.Name(), "."+d.supervisorID+".ext4") {
			continue
		}
		if err := os.RemoveAll(filepath.Join(d.rootfsDir(), e.Name())); err != nil {
			return err
		}
	}
	return nil
}

// dropPartial removes what builds and snapshots a previous run did not
// finish: their work directories start with a dot and are renamed into
// place only when complete.
func dropPartial(dirs ...string) error {
	for _, dir := range dirs {
		entries, err := os.ReadDir(dir)
		if err != nil {
			return err
		}
		for _, e := range entries {
			if !strings.HasPrefix(e.Name(), ".") {
				continue
			}
			if err := os.RemoveAll(filepath.Join(dir, e.Name())); err != nil {
				return err
			}
		}
	}
	return nil
}

// layersPath is where the drive holding these layers, in order, is cached
// on this host, or "" when there are none.
func (d *Driver) layersPath(layers []string) string {
	if len(layers) == 0 {
		return ""
	}
	h := sha256.New()
	for _, l := range layers {
		h.Write([]byte(l))
		h.Write([]byte{0})
	}
	return filepath.Join(d.layersDir(), hex.EncodeToString(h.Sum(nil))+".ext4")
}

// buildRootfs flattens the image into a directory, adds the supervisor and
// the mount points init needs, and packs it into an ext4 image.
func (d *Driver) buildRootfs(ctx context.Context, img v1.Image, out string) error {
	return d.buildDrive(ctx, out, rootfsSlackMiB, func(root string) error {
		// Extract applies the image's layers in order, whiteouts included,
		// as one tar stream of the final filesystem.
		image := mutate.Extract(img)
		defer func() { _ = image.Close() }()
		if err := extract(ctx, root, rootfsLimits, image); err != nil {
			return fmt.Errorf("extract image: %w", err)
		}
		if err := d.installSupervisor(root); err != nil {
			return fmt.Errorf("install supervisor: %w", err)
		}
		return nil
	})
}

// buildLayers extracts the layers in order into a directory and packs it
// into an ext4 image, for the guest to lay over its root.
func (d *Driver) buildLayers(ctx context.Context, layers []driver.Layer, out string) error {
	return d.buildDrive(ctx, out, layersSlackMiB, func(root string) error {
		readers := make([]*layerReader, len(layers))
		streams := make([]io.Reader, len(layers))
		for i, l := range layers {
			readers[i] = &layerReader{ctx: ctx, layer: l}
			streams[i] = readers[i]
		}
		defer func() {
			for _, r := range readers {
				r.close()
			}
		}()
		if err := extract(ctx, root, layersLimits, streams...); err != nil {
			return fmt.Errorf("extract layers: %w", err)
		}
		return checkLayers(root)
	})
}

// checkLayers rejects extracted layers that would shadow what the guest
// takes from the image once the drive is laid over it: the supervisor, and
// the directories init mounts over. Anything other than a directory at one
// of those paths hides the image's directory in the overlay.
func checkLayers(dir string) error {
	for _, d := range guestDirs {
		fi, err := os.Lstat(filepath.Join(dir, d))
		if errors.Is(err, os.ErrNotExist) {
			continue
		}
		if err != nil {
			return err
		}
		if !fi.IsDir() {
			return fmt.Errorf("layers replace /%s with a non-directory", d)
		}
	}
	// sbin, if present, is a real directory, so this cannot follow a link.
	_, err := os.Lstat(filepath.Join(dir, strings.TrimPrefix(supervisorPath, "/")))
	if err == nil {
		return fmt.Errorf("layers replace %s", supervisorPath)
	}
	if !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return nil
}

// Room left in a drive beyond its files, in MiB: the root filesystem gets
// enough for a runtime's caches, a layer drive only ext4's own overhead.
const (
	rootfsSlackMiB = 64
	layersSlackMiB = 4
)

// buildDrive has fill populate a fresh directory next to out, then packs it
// into an ext4 image at out with mke2fs -d, which needs neither root nor a
// loop device, with slack MiB to spare.
func (d *Driver) buildDrive(ctx context.Context, out string, slack int64, fill func(root string) error) error {
	if err := os.MkdirAll(filepath.Dir(out), 0o750); err != nil {
		return err
	}
	work, err := os.MkdirTemp(filepath.Dir(out), ".build-*")
	if err != nil {
		return err
	}
	defer func() { _ = os.RemoveAll(work) }()
	root := filepath.Join(work, "root")
	if err := os.Mkdir(root, 0o755); err != nil { //nolint:gosec // becomes a guest filesystem
		return err
	}
	if err := fill(root); err != nil {
		return err
	}

	size, inodes, err := driveSize(root)
	if err != nil {
		return err
	}
	// Two builds of the same drive may run at once; each writes its own file
	// and the rename makes one of them the result.
	f, err := os.CreateTemp(filepath.Dir(out), ".drive-*.ext4")
	if err != nil {
		return err
	}
	tmp := f.Name()
	_ = f.Close()
	mkfs := exec.CommandContext(ctx, "mke2fs", "-q", "-F", "-t", "ext4", "-m", "0", "-N", strconv.FormatInt(inodes, 10), //nolint:gosec // paths are ours
		"-E", "root_owner=0:0", "-d", root, tmp, fmt.Sprintf("%dM", size+slack))
	if msg, err := mkfs.CombinedOutput(); err != nil {
		_ = os.Remove(tmp)
		return fmt.Errorf("mke2fs: %w: %s", err, bytes.TrimSpace(msg))
	}
	// Jails hard-link this file, and each microVM's uid must be able to read
	// it. Nothing may write it: the drive is read-only and shared.
	if err := os.Chmod(tmp, 0o444); err != nil { //nolint:gosec // read by every microVM uid
		_ = os.Remove(tmp)
		return err
	}
	return os.Rename(tmp, out)
}

// fileSize is the size of the file at path, or 0 when there is none.
func fileSize(path string) int64 {
	if path == "" {
		return 0
	}
	fi, err := os.Stat(path)
	if err != nil {
		return 0
	}
	return fi.Size()
}

// installSupervisor adds the mount points init needs and the supervisor to
// an extracted image. The image is untrusted and the host runs as root, so
// every write goes through an os.Root: a symlink in the image that points
// outside it, such as sbin -> /etc, fails the build instead of letting the
// write land on the host.
func (d *Driver) installSupervisor(dir string) error {
	root, err := os.OpenRoot(dir)
	if err != nil {
		return err
	}
	defer func() { _ = root.Close() }()
	for _, mount := range guestDirs {
		if err := root.MkdirAll(mount, 0o755); err != nil { //nolint:gosec // guest filesystem; mount points must be world-searchable
			return err
		}
	}
	// Remove does not follow a final symlink, so whatever the image had at
	// this path goes, and O_EXCL makes the file below a new one.
	bin := strings.TrimPrefix(supervisorPath, "/")
	if err := root.Remove(bin); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	in, err := os.Open(d.cfg.SupervisorBin)
	if err != nil {
		return err
	}
	defer func() { _ = in.Close() }()
	out, err := root.OpenFile(bin, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o755)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		_ = out.Close()
		return err
	}
	if err := out.Close(); err != nil {
		return err
	}
	id := strconv.Itoa(supervisor.FunctionUID)
	if err := addEntry(root, "etc/passwd", supervisor.FunctionUser+":x:"+id+":"+id+":"+supervisor.FunctionUser+":/tmp:/sbin/nologin"); err != nil {
		return err
	}
	return addEntry(root, "etc/group", supervisor.FunctionUser+":x:"+id+":")
}

// maxAccountFileBytes bounds the passwd or group file addEntry reads.
const maxAccountFileBytes = 1 << 20

// addEntry appends line to an image's passwd or group file, if it has one
// that does not already name the same user or group.
func addEntry(root *os.Root, file, line string) error {
	// A link, even one inside the image, or an outsized file is left alone.
	if fi, err := root.Lstat(file); err != nil || !fi.Mode().IsRegular() || fi.Size() > maxAccountFileBytes {
		return nil
	}
	have, err := root.ReadFile(file)
	if err != nil {
		return err
	}
	entry, _, _ := strings.Cut(line, ":")
	for l := range strings.Lines(string(have)) {
		if strings.HasPrefix(l, entry+":") {
			return nil
		}
	}
	if len(have) > 0 && have[len(have)-1] != '\n' {
		line = "\n" + line
	}
	f, err := root.OpenFile(file, os.O_WRONLY|os.O_APPEND, 0)
	if err != nil {
		return err
	}
	if _, err := f.WriteString(line + "\n"); err != nil {
		_ = f.Close()
		return err
	}
	return f.Close()
}

func copyFile(src, dst string, mode os.FileMode) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer func() { _ = in.Close() }()
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, mode)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		_ = out.Close()
		return err
	}
	return out.Close()
}

// driveSize is how many MiB an ext4 drive holding dir needs, and how many
// inodes. Every file and directory takes whole blocks and an inode, which
// dominates for a tree of many small files such as a toolchain, and the
// journal and block group metadata take a share of the whole.
func driveSize(dir string) (mib, inodes int64, err error) {
	const (
		blockBytes = 4096
		inodeBytes = 256
	)
	var blocks int64
	err = filepath.WalkDir(dir, func(_ string, d os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		info, err := d.Info()
		if err != nil {
			return err
		}
		inodes++
		if info.Mode().IsRegular() || info.IsDir() {
			blocks += (info.Size() + blockBytes - 1) / blockBytes
		}
		return nil
	})
	// A tenth for the journal and metadata, and room for more inodes than
	// there are entries.
	inodes += inodes/10 + 1024
	need := blocks*blockBytes + inodes*inodeBytes
	return (need+need/10)>>20 + 1, inodes, err
}

// layerReader reads a layer's archive, opened on first read, decompressed
// when it is gzipped. Once the archive ends, verify checks its digest.
type layerReader struct {
	ctx   context.Context
	layer driver.Layer
	raw   io.ReadCloser
	sum   hash.Hash
	body  *bufio.Reader // raw, through sum
	tar   io.Reader     // body, decompressed when gzipped
}

func (r *layerReader) Read(p []byte) (int, error) {
	if r.tar == nil {
		if err := r.open(); err != nil {
			return 0, err
		}
	}
	return r.tar.Read(p)
}

func (r *layerReader) open() error {
	raw, err := r.layer.Open(r.ctx)
	if err != nil {
		return fmt.Errorf("open layer %s: %w", r.layer.SHA256, err)
	}
	r.raw, r.sum = raw, sha256.New()
	r.body = bufio.NewReader(io.TeeReader(raw, r.sum))
	r.tar = r.body
	if magic, _ := r.body.Peek(2); len(magic) == 2 && magic[0] == 0x1f && magic[1] == 0x8b {
		gz, err := gzip.NewReader(r.body)
		if err != nil {
			return fmt.Errorf("layer %s: %w", r.layer.SHA256, err)
		}
		r.tar = gz
	}
	return nil
}

// verify reads the rest of the raw archive, without decompressing it, and
// checks its digest.
func (r *layerReader) verify() error {
	if r.body == nil {
		return fmt.Errorf("layer %s was never read", r.layer.SHA256)
	}
	if _, err := io.Copy(io.Discard, r.body); err != nil {
		return fmt.Errorf("read layer %s: %w", r.layer.SHA256, err)
	}
	if got := hex.EncodeToString(r.sum.Sum(nil)); got != r.layer.SHA256 {
		return fmt.Errorf("layer %s: content has digest %s", r.layer.SHA256, got)
	}
	return nil
}

// close releases the archive, read to the end or not.
func (r *layerReader) close() {
	if r.raw != nil {
		_ = r.raw.Close()
	}
}
