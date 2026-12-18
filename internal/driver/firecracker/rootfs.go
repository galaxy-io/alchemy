package firecracker

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"maps"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"github.com/google/go-containerregistry/pkg/authn"
	"github.com/google/go-containerregistry/pkg/name"
	v1 "github.com/google/go-containerregistry/pkg/v1"
	"github.com/google/go-containerregistry/pkg/v1/remote"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
	"github.com/galaxy-io/alchemy/internal/driver"
	"github.com/galaxy-io/alchemy/internal/guestfs"
)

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

	// Only an image the operator runs may choose its compile's user, such as root.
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

// rootfsDigest is the image digest in the name of a cached root filesystem.
func (d *Driver) rootfsDigest(file string) string {
	return strings.Replace(strings.TrimSuffix(file, "."+d.supervisorID+".ext4"), "-", ":", 1)
}

// markUsed stamps a cached root filesystem with now, its last use.
func (d *Driver) markUsed(rootfs string) {
	now := time.Now()
	if err := os.Chtimes(rootfs, now, now); err != nil {
		d.log.Debug("mark rootfs used", "path", rootfs, "err", err)
	}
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

// buildRootfs makes the image's root filesystem, with the supervisor and
// the mount points init needs, in a builder microVM.
func (d *Driver) buildRootfs(ctx context.Context, img v1.Image, out string) error {
	layers, err := img.Layers()
	if err != nil {
		return err
	}
	blobs := make([]blob, len(layers))
	for i, l := range layers {
		digest, err := l.Digest()
		if err != nil {
			return err
		}
		sum, err := digestHex(digest.String())
		if err != nil {
			return err
		}
		// The registry's blob, checked against its digest as it is read.
		blobs[i] = blob{sha256: sum, open: func(context.Context) (io.ReadCloser, error) { return l.Compressed() }}
	}
	return d.buildInVM(ctx, supervisorv1.BuildRequest_KIND_ROOTFS, guestfs.RootfsLimits, rootfsSlackMiB, blobs, out)
}

// buildLayers makes a drive of the layers, in order, for the guest to lay
// over its root, in a builder microVM.
func (d *Driver) buildLayers(ctx context.Context, layers []driver.Layer, out string) error {
	blobs := make([]blob, len(layers))
	for i, l := range layers {
		blobs[i] = blob{sha256: l.SHA256, open: l.Open}
	}
	return d.buildInVM(ctx, supervisorv1.BuildRequest_KIND_LAYERS, guestfs.LayersLimits, layersSlackMiB, blobs, out)
}

// Room left in a drive beyond its files, in MiB: the root filesystem gets
// enough for a runtime's caches, a layer drive only ext4's own overhead.
const (
	rootfsSlackMiB = 64
	layersSlackMiB = 4
)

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
