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
	"sync"
	"syscall"
	"time"

	"connectrpc.com/connect"

	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
	"github.com/galaxy-io/alchemy/api/supervisor/v1/supervisorv1connect"
	"github.com/galaxy-io/alchemy/internal/driver"
	"github.com/galaxy-io/alchemy/internal/supervisor"
)

// A sandbox is a microVM with a second, writable drive of its own. The guest
// lays that disk over the image as its root, so what a command writes stays
// on the disk, which outlives the microVM.

const (
	// stopTimeout bounds the guest's own shutdown before the microVM is killed.
	stopTimeout = 15 * time.Second
	// diskMode keeps a disk to the microVM that holds it.
	diskMode = 0o600
)

// sandboxArgs boots the guest as a sandbox.
const sandboxArgs = " " + supervisor.ModeArg + "=" + supervisor.ModeSandbox

// diskID is what a sandbox id may look like, since it names a file.
var diskID = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$`)

// disksDir holds every sandbox's disk, named by sandbox id.
func (d *Driver) disksDir() string { return filepath.Join(d.cfg.DataDir, "disks") }

// diskExt ends the name of every sandbox disk and savedExt that of its backup mark.
const (
	diskExt  = ".ext4"
	savedExt = ".saved"
)

func (d *Driver) savedPath(id string) string { return filepath.Join(d.disksDir(), id+savedExt) }

func (d *Driver) diskPath(id string) string { return filepath.Join(d.disksDir(), id+diskExt) }

// DiskPath is where id's disk is, whether or not it exists.
func (d *Driver) DiskPath(id string) string { return d.diskPath(id) }

// statBlockBytes is the unit of a file's block count.
const statBlockBytes = 512

// allocated is the bytes fi takes on disk, which for a sparse file is less than its size.
func allocated(fi os.FileInfo) int64 {
	if st, ok := fi.Sys().(*syscall.Stat_t); ok {
		return st.Blocks * statBlockBytes
	}
	return fi.Size()
}

// DiskUsage is what the caches and the sandbox disks take on disk.
func (d *Driver) DiskUsage() driver.DiskUsage {
	var usage driver.DiskUsage
	for _, dir := range []string{d.rootfsDir(), d.layersDir(), d.snapshotsDir()} {
		_ = filepath.WalkDir(dir, func(_ string, e os.DirEntry, err error) error {
			if err != nil || e.IsDir() {
				return nil //nolint:nilerr // a file that went away takes no room
			}
			if fi, err := e.Info(); err == nil {
				usage.CacheBytes += allocated(fi)
			}
			return nil
		})
	}
	entries, _ := os.ReadDir(d.disksDir())
	for _, e := range entries {
		id, isDisk := strings.CutSuffix(e.Name(), diskExt)
		fi, err := e.Info()
		if !isDisk || strings.HasPrefix(id, ".") || err != nil {
			continue
		}
		saved, err := os.Stat(d.savedPath(id))
		usage.Disks = append(usage.Disks, driver.SandboxDisk{
			ID: id, SizeBytes: fi.Size(), Bytes: allocated(fi), UsedAt: fi.ModTime(),
			// A write to the disk after the mark makes it stale.
			Saved: err == nil && !saved.ModTime().Before(fi.ModTime()),
		})
	}
	return usage
}

// MarkDiskSaved stamps id's disk as backed up now.
func (d *Driver) MarkDiskSaved(id string) error {
	if !diskID.MatchString(id) {
		return fmt.Errorf("sandbox id %q cannot name a disk", id)
	}
	if err := os.WriteFile(d.savedPath(id), nil, diskMode); err != nil {
		return err
	}
	now := time.Now()
	return os.Chtimes(d.savedPath(id), now, now)
}

// ensureDisk makes an empty ext4 disk of mib MiB for id unless it has one.
// Zero makes none, so a lost disk is never replaced by a blank one.
func (d *Driver) ensureDisk(ctx context.Context, id string, mib uint32) error {
	out := d.diskPath(id)
	if _, err := os.Stat(out); err == nil {
		return nil
	}
	if mib == 0 {
		return errors.New("the sandbox has no disk on this host")
	}
	f, err := os.CreateTemp(d.disksDir(), ".disk-*.ext4")
	if err != nil {
		return err
	}
	tmp := f.Name()
	_ = f.Close()
	// The file is sparse: the disk takes what the guest writes, not its size.
	mkfs := exec.CommandContext(ctx, "mke2fs", "-q", "-F", "-t", "ext4", "-m", "0", "-E", "root_owner=0:0", tmp, fmt.Sprintf("%dM", mib)) //nolint:gosec // paths are ours
	if msg, err := mkfs.CombinedOutput(); err != nil {
		_ = os.Remove(tmp)
		return fmt.Errorf("mke2fs: %w: %s", err, bytes.TrimSpace(msg))
	}
	if err := os.Chmod(tmp, diskMode); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	return os.Rename(tmp, out)
}

// RemoveDisk deletes id's disk, unless a microVM holds it.
func (d *Driver) RemoveDisk(id string) error {
	if !diskID.MatchString(id) {
		return fmt.Errorf("sandbox id %q cannot name a disk", id)
	}
	// Held across the removal, so no start claims the disk halfway.
	d.sandboxesMu.Lock()
	defer d.sandboxesMu.Unlock()
	if d.sandboxes[id] {
		return fmt.Errorf("sandbox %q is running", id)
	}
	if err := os.Remove(d.diskPath(id)); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	_ = os.Remove(d.savedPath(id))
	return nil
}

// StartSandbox boots sb's image with its disk as the second drive and has
// the guest mount the disk as its root.
func (d *Driver) StartSandbox(ctx context.Context, sb *driver.Sandbox) (_ driver.SandboxInstance, err error) {
	if !diskID.MatchString(sb.ID) {
		return nil, fmt.Errorf("sandbox id %q cannot name a disk", sb.ID)
	}
	if err := d.claim(sb.ID); err != nil {
		return nil, err
	}
	defer func() {
		if err != nil {
			d.unclaim(sb.ID)
		}
	}()
	if err := d.ensureDisk(ctx, sb.ID, sb.DiskMiB); err != nil {
		return nil, fmt.Errorf("disk: %w", err)
	}
	a := &driver.Artifact{Digest: sb.Digest, VCPUs: sb.VCPUs, MemoryMiB: sb.MemoryMiB, Egress: sb.Egress}
	var client supervisorv1connect.SandboxServiceClient
	vm, err := d.start(ctx, a, map[string]string{d.diskPath(sb.ID): jailDisk}, func(s *instance, ctx context.Context, a *driver.Artifact) error {
		// The link shares the disk's owner, which is this microVM's uid now.
		if err := os.Chown(s.jail.host(jailDisk), s.uid, s.uid); err != nil {
			return err
		}
		if err := s.bootVM(ctx, a, sandboxArgs, []step{s.drive("disk", jailDisk, false)}); err != nil {
			return err
		}
		client = supervisorv1connect.NewSandboxServiceClient(&http.Client{Transport: s.transport}, supervisorURL,
			connect.WithReadMaxBytes(maxSupervisorMessage))
		if _, err := client.Mount(ctx, connect.NewRequest(&supervisorv1.MountRequest{
			Env:        sb.Env,
			WorkingDir: sb.WorkingDir,
			HostTimeMs: time.Now().UnixMilli(),
			Hostname:   sb.Hostname,
		})); err != nil {
			return s.failed(fmt.Errorf("mount disk: %w", err))
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return &sandbox{instance: vm, client: client, sandboxID: sb.ID}, nil
}

// claim holds id's disk for one microVM, since two would corrupt it.
func (d *Driver) claim(id string) error {
	d.sandboxesMu.Lock()
	defer d.sandboxesMu.Unlock()
	if d.sandboxes[id] {
		return fmt.Errorf("sandbox %q is already running", id)
	}
	if d.sandboxes == nil {
		d.sandboxes = make(map[string]bool)
	}
	d.sandboxes[id] = true
	return nil
}

// unclaim gives id's disk back to root and frees it for the next microVM, so
// the stopped disk is not left to a uid the next microVM may get.
func (d *Driver) unclaim(id string) {
	d.sandboxesMu.Lock()
	defer d.sandboxesMu.Unlock()
	if err := os.Chown(d.diskPath(id), 0, 0); err != nil && !errors.Is(err, os.ErrNotExist) {
		d.log.Warn("give sandbox disk back to root", "sandbox_id", id, "err", err)
	}
	delete(d.sandboxes, id)
}

// sandbox is a running sandbox's microVM and the client of its guest.
type sandbox struct {
	*instance
	client    supervisorv1connect.SandboxServiceClient
	sandboxID string
	released  sync.Once
}

// Exited is closed once the microVM's process is gone.
func (s *sandbox) Exited() <-chan struct{} { return s.exited }

// Release kills the microVM, once, then frees its disk for the next start.
func (s *sandbox) Release(ctx context.Context) {
	s.released.Do(func() {
		s.instance.Release(ctx)
		s.driver.unclaim(s.sandboxID)
	})
}

func (s *sandbox) Exec(ctx context.Context, req *supervisorv1.ExecRequest, stdout, stderr io.Writer) (*supervisorv1.ExecResult, error) {
	stream, err := s.client.Exec(ctx, connect.NewRequest(req))
	if err != nil {
		return nil, err
	}
	defer func() { _ = stream.Close() }()
	for stream.Receive() {
		switch ev := stream.Msg().GetEvent().(type) {
		case *supervisorv1.ExecResponse_Stdout:
			if _, err := stdout.Write(ev.Stdout); err != nil {
				return nil, fmt.Errorf("write stdout: %w", err)
			}
		case *supervisorv1.ExecResponse_Stderr:
			if _, err := stderr.Write(ev.Stderr); err != nil {
				return nil, fmt.Errorf("write stderr: %w", err)
			}
		case *supervisorv1.ExecResponse_Result:
			return ev.Result, nil
		}
	}
	if err := stream.Err(); err != nil {
		return nil, err
	}
	return nil, errors.New("the guest ended the command without a result")
}

func (s *sandbox) OpenShell(ctx context.Context, req *supervisorv1.OpenShellRequest, send func(*supervisorv1.OpenShellResponse) error) error {
	stream, err := s.client.OpenShell(ctx, connect.NewRequest(req))
	if err != nil {
		return err
	}
	defer func() { _ = stream.Close() }()
	for stream.Receive() {
		if err := send(stream.Msg()); err != nil {
			return err
		}
	}
	return stream.Err()
}

func (s *sandbox) WriteShell(ctx context.Context, req *supervisorv1.WriteShellRequest) error {
	_, err := s.client.WriteShell(ctx, connect.NewRequest(req))
	return err
}

func (s *sandbox) ResizeShell(ctx context.Context, req *supervisorv1.ResizeShellRequest) error {
	_, err := s.client.ResizeShell(ctx, connect.NewRequest(req))
	return err
}

func (s *sandbox) Stats(ctx context.Context) (*supervisorv1.StatsResponse, error) {
	resp, err := s.client.Stats(ctx, connect.NewRequest(&supervisorv1.StatsRequest{}))
	if err != nil {
		return nil, err
	}
	return resp.Msg, nil
}

// Stop has the guest end its processes and flush the disk, then kills the
// microVM either way. With ifIdle set, a guest that is in use or did not
// answer keeps running.
func (s *sandbox) Stop(ctx context.Context, ifIdle time.Duration) (bool, error) {
	stopCtx, cancel := context.WithTimeout(ctx, stopTimeout)
	defer cancel()
	resp, err := s.client.Stop(stopCtx, connect.NewRequest(&supervisorv1.StopRequest{IfIdleMs: ifIdle.Milliseconds()}))
	switch {
	case err == nil && resp.Msg.GetBusy():
		return false, nil
	case err != nil && ifIdle > 0 && !connect.IsWireError(err):
		return false, fmt.Errorf("stop guest: %w", err)
	}
	s.Release(context.WithoutCancel(ctx))
	if err != nil {
		return true, fmt.Errorf("stop guest: %w", err)
	}
	return true, nil
}
