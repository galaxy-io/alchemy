package firecracker

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"

	"connectrpc.com/connect"

	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
	"github.com/galaxy-io/alchemy/api/supervisor/v1/supervisorv1connect"
	"github.com/galaxy-io/alchemy/internal/driver"
	"github.com/galaxy-io/alchemy/internal/guestfs"
	"github.com/galaxy-io/alchemy/internal/supervisor"
)

// Every image and layer drive is built in a builder microVM: the archives
// are untrusted, so the host only copies their bytes and never parses them.
const (
	// builderDigest names the builder's root filesystem in the rootfs cache.
	builderDigest    = "builder"
	builderVCPUs     = 1
	builderMemoryMiB = 512
	// maxBuilders bounds what builds take outside the host's budget.
	maxBuilders = 2
	// sectorBytes is the unit Firecracker sizes a drive in.
	sectorBytes = 512
	buildArgs   = " " + supervisor.ModeArg + "=" + supervisor.ModeBuild
	jailInput   = "/input"
	jailOutput  = "/output.ext4"
	// blockBytes is what a small file takes at least on an ext4 drive.
	blockBytes = 4096
)

// builderTools are what a build guest runs, from the host's e2fsprogs.
var builderTools = []string{"mke2fs", "e2fsck", "resize2fs"}

// ldPath is a library ldd resolved, or the dynamic loader.
var ldPath = regexp.MustCompile(`(/\S+) \(0x`)

// blob is one archive to copy, verbatim, to a build's input drive.
type blob struct {
	sha256 string
	open   func(ctx context.Context) (io.ReadCloser, error)
}

// ensureBuilder packs the builder's root filesystem unless this host has it:
// the supervisor, e2fsprogs and the libraries they load, all from the host.
func (d *Driver) ensureBuilder(ctx context.Context) error {
	out := d.rootfsPath(builderDigest)
	if _, err := os.Stat(out); err == nil {
		return nil
	}
	work, err := os.MkdirTemp(d.rootfsDir(), ".builder-*")
	if err != nil {
		return err
	}
	defer func() { _ = os.RemoveAll(work) }()
	root := filepath.Join(work, "root")
	for _, dir := range append([]string{"etc"}, guestfs.GuestDirs...) {
		if err := os.MkdirAll(filepath.Join(root, dir), 0o755); err != nil { //nolint:gosec // guest filesystem
			return err
		}
	}
	if err := copyFile(d.cfg.SupervisorBin, filepath.Join(root, guestfs.SupervisorPath), 0o755); err != nil {
		return err
	}
	// e2fsprogs finds mounts through /etc/mtab.
	if err := os.Symlink("/proc/self/mounts", filepath.Join(root, "etc", "mtab")); err != nil {
		return err
	}
	for _, tool := range builderTools {
		bin, err := exec.LookPath(tool)
		if err != nil {
			return fmt.Errorf("builds need %s: %w", tool, err)
		}
		if err := copyFile(bin, filepath.Join(root, "sbin", tool), 0o755); err != nil {
			return err
		}
		if err := copyLibraries(ctx, bin, root); err != nil {
			return fmt.Errorf("%s: %w", tool, err)
		}
	}
	return mkfsFrom(ctx, root, out)
}

// copyLibraries copies the shared libraries ldd finds for bin into root, at
// the same paths.
func copyLibraries(ctx context.Context, bin, root string) error {
	out, err := exec.CommandContext(ctx, "ldd", bin).Output() //nolint:gosec // a host tool found on PATH
	if err != nil {
		return fmt.Errorf("ldd: %w", err)
	}
	for _, m := range ldPath.FindAllSubmatch(out, -1) {
		lib := string(m[1])
		dst := filepath.Join(root, lib)
		if _, err := os.Stat(dst); err == nil {
			continue
		}
		if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil { //nolint:gosec // guest filesystem
			return err
		}
		if err := copyFile(lib, dst, 0o755); err != nil {
			return err
		}
	}
	return nil
}

// mkfsFrom packs dir, which holds only the host's own files, into a
// read-only ext4 drive at out.
func mkfsFrom(ctx context.Context, dir, out string) error {
	tmp := out + ".tmp"
	_ = os.Remove(tmp)
	// mke2fs sizes the drive from the files, with room for their metadata.
	var size int64
	err := filepath.WalkDir(dir, func(_ string, e os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		info, err := e.Info()
		if err != nil {
			return err
		}
		size += info.Size() + blockBytes
		return nil
	})
	if err != nil {
		return err
	}
	mib := (size+size/2)>>20 + rootfsSlackMiB
	mkfs := exec.CommandContext(ctx, "mke2fs", "-q", "-F", "-t", "ext4", "-m", "0", //nolint:gosec // paths are ours
		"-E", "root_owner=0:0", "-d", dir, tmp, fmt.Sprintf("%dM", mib))
	if msg, err := mkfs.CombinedOutput(); err != nil {
		_ = os.Remove(tmp)
		return fmt.Errorf("mke2fs: %w: %s", err, bytes.TrimSpace(msg))
	}
	if err := os.Chmod(tmp, 0o444); err != nil { //nolint:gosec // read by every microVM uid
		return err
	}
	return os.Rename(tmp, out)
}

// buildInVM makes out a read-only ext4 drive of kind from blobs, inside a
// builder microVM with no network. Callers that miss the same drive at once
// share one build.
func (d *Driver) buildInVM(ctx context.Context, kind supervisorv1.BuildRequest_Kind, limits guestfs.Limits, slack int64, blobs []blob, out string) error {
	_, err, _ := d.builds.Do(out, func() (any, error) {
		if _, err := os.Stat(out); err == nil {
			return nil, nil
		}
		select {
		case d.builders <- struct{}{}:
			defer func() { <-d.builders }()
		case <-ctx.Done():
			return nil, ctx.Err()
		}
		return nil, d.runBuilder(ctx, kind, limits, slack, blobs, out)
	})
	return err
}

func (d *Driver) runBuilder(ctx context.Context, kind supervisorv1.BuildRequest_Kind, limits guestfs.Limits, slack int64, blobs []blob, out string) error {
	if err := os.MkdirAll(filepath.Dir(out), 0o750); err != nil {
		return err
	}
	work, err := os.MkdirTemp(filepath.Dir(out), ".build-*")
	if err != nil {
		return err
	}
	defer func() { _ = os.RemoveAll(work) }()
	input, output := filepath.Join(work, "input"), filepath.Join(work, "output.ext4")
	layers, err := writeInput(ctx, input, blobs, outputBytes(limits))
	if err != nil {
		return err
	}
	// Sparse: the drive only takes the space the build writes.
	most := outputBytes(limits)
	if err := os.WriteFile(output, nil, 0o600); err != nil {
		return err
	}
	if err := os.Truncate(output, most); err != nil {
		return err
	}

	a := &driver.Artifact{Digest: builderDigest, VCPUs: builderVCPUs, MemoryMiB: builderMemoryMiB}
	vm, err := d.start(ctx, a, map[string]string{input: jailInput, output: jailOutput}, func(s *instance, ctx context.Context, a *driver.Artifact) error {
		// The link shares the drive's owner, which is this microVM's uid now.
		if err := os.Chown(s.jail.host(jailOutput), s.uid, s.uid); err != nil {
			return err
		}
		return s.bootVM(ctx, a, buildArgs, []step{s.drive("input", jailInput, true), s.drive("output", jailOutput, false)})
	})
	if err != nil {
		return fmt.Errorf("builder: %w", err)
	}
	defer vm.Release(context.WithoutCancel(ctx))
	client := supervisorv1connect.NewBuilderServiceClient(&http.Client{Transport: vm.transport}, supervisorURL,
		connect.WithReadMaxBytes(maxSupervisorMessage))
	resp, err := client.Build(ctx, connect.NewRequest(&supervisorv1.BuildRequest{Kind: kind, Layers: layers, SlackMib: slack}))
	if err != nil {
		return vm.failed(fmt.Errorf("build: %w", err))
	}
	size := resp.Msg.GetSizeBytes()
	if size <= 0 || size > most {
		return fmt.Errorf("builder reported a %d byte drive", size)
	}
	if err := os.Truncate(output, size); err != nil {
		return err
	}
	// No microVM uid may keep it. Jails hard-link it, and every microVM must
	// read it, but nothing may write it.
	if err := os.Chown(output, 0, 0); err != nil {
		return err
	}
	if err := os.Chmod(output, 0o444); err != nil { //nolint:gosec // read by every microVM uid
		return err
	}
	return os.Rename(output, out)
}

// writeInput copies blobs one after another into a new file at path, at
// most limit bytes in all, and says where each landed.
func writeInput(ctx context.Context, path string, blobs []blob, limit int64) ([]*supervisorv1.BuildLayer, error) {
	// Every microVM uid may read it; only its builder's jail links it.
	f, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o444) //nolint:gosec // read by the builder's uid
	if err != nil {
		return nil, err
	}
	var layers []*supervisorv1.BuildLayer
	var off int64
	for _, b := range blobs {
		n, err := copyBlob(ctx, f, b, limit-off)
		if err != nil {
			_ = f.Close()
			return nil, fmt.Errorf("layer %s: %w", b.sha256, err)
		}
		layers = append(layers, &supervisorv1.BuildLayer{Offset: off, Size: n, Sha256: b.sha256})
		off += n
	}
	// The guest sees whole sectors only, so the last one is padded.
	if err := f.Truncate((off + sectorBytes - 1) / sectorBytes * sectorBytes); err != nil {
		_ = f.Close()
		return nil, err
	}
	return layers, f.Close()
}

func copyBlob(ctx context.Context, w io.Writer, b blob, room int64) (int64, error) {
	r, err := b.open(ctx)
	if err != nil {
		return 0, err
	}
	defer func() { _ = r.Close() }()
	n, err := io.Copy(w, io.LimitReader(r, room+1))
	if err != nil {
		return n, err
	}
	if n > room {
		return n, errors.New("layers are larger than a drive may hold")
	}
	return n, nil
}

// outputBytes is the most an output drive may need: limits' bytes, a block
// for every entry, and a tenth more for ext4's own metadata.
func outputBytes(l guestfs.Limits) int64 {
	n := l.Bytes + l.Entries*blockBytes
	return n + n/10
}

// digestHex is the hex of a sha256 digest such as sha256:abc.
func digestHex(digest string) (string, error) {
	alg, sum, ok := strings.Cut(digest, ":")
	if !ok || alg != "sha256" {
		return "", fmt.Errorf("layer digest %q is not sha256", digest)
	}
	return sum, nil
}
