package main

import (
	"bytes"
	"errors"
	"fmt"
	"net"
	"os"
	"path/filepath"

	"github.com/mdlayher/vsock"
	"golang.org/x/sys/unix"
)

// layersDevice is the second drive, when the host attached one: the
// version's layers, laid over the root filesystem before anything runs.
const layersDevice = "/dev/vdb"

// diskDevice is a sandbox's writable drive, the second one.
const diskDevice = "/dev/vdb"

// A build guest reads archives from its second drive and makes its third
// a filesystem, mounted at buildDir while it is filled.
const (
	buildInput  = "/dev/vdb"
	buildOutput = "/dev/vdc"
	buildDir    = "/run/build"
)

// stage is where a new root is put together before the guest moves into it.
const stage = "/run"

// devptsOptions gives each mount its own ptys, owned by the tty group.
const devptsOptions = "newinstance,ptmxmode=0666,mode=0620,gid=5"

// overlayFeatures that tie a disk to one build of the root filesystem stay off.
const overlayFeatures = ",index=off,redirect_dir=off,metacopy=off"

// resolvConf is where the guest's resolvers are listed.
const resolvConf = "/etc/resolv.conf"

// fifreeze is the FIFREEZE ioctl of linux/fs.h, which x/sys does not name.
const fifreeze = 0xc0045877

type mount struct {
	source, target, fstype string
	flags                  uintptr
	data                   string
}

var (
	procMount = mount{"proc", "/proc", "proc", unix.MS_NOSUID | unix.MS_NOEXEC | unix.MS_NODEV, ""}
	sysMount  = mount{"sysfs", "/sys", "sysfs", unix.MS_NOSUID | unix.MS_NOEXEC | unix.MS_NODEV, ""}
	tmpMount  = mount{"tmpfs", "/tmp", "tmpfs", unix.MS_NOSUID | unix.MS_NODEV, "mode=1777"}
	runMount  = mount{"tmpfs", "/run", "tmpfs", unix.MS_NOSUID | unix.MS_NODEV, "mode=755"}
	ptsMount  = mount{"devpts", "/dev/pts", "devpts", unix.MS_NOSUID | unix.MS_NOEXEC, devptsOptions}
	shmMount  = mount{"tmpfs", "/dev/shm", "tmpfs", unix.MS_NOSUID | unix.MS_NODEV, "mode=1777"}
)

// devLinks are the /dev entries shells expect that devtmpfs does not make.
var devLinks = map[string]string{
	"/dev/fd":     "/proc/self/fd",
	"/dev/stdin":  "/proc/self/fd/0",
	"/dev/stdout": "/proc/self/fd/1",
	"/dev/stderr": "/proc/self/fd/2",
}

// disk stays open so the drive can be frozen once the new root hides it.
var disk *os.File

// initGuest does the minimum an init process must do before anything else
// can run. The root filesystem is the function's image, mounted read-only by
// the kernel; /dev is devtmpfs, which the guest kernel mounts itself and
// overlayLayers carries over to the new root.
func initGuest() error {
	if err := overlayLayers(); err != nil {
		return fmt.Errorf("layers: %w", err)
	}
	if err := mountAll(procMount, sysMount, tmpMount, runMount); err != nil {
		return err
	}
	useKernelDNS()
	return nil
}

// initBuild mounts what a build guest needs. Its second drive is the
// build's input, not layers, and it has no network.
func initBuild() error {
	// The kernel gives init no PATH, and the build runs e2fsprogs.
	if err := os.Setenv("PATH", "/sbin:/usr/sbin:/bin:/usr/bin"); err != nil {
		return err
	}
	return mountAll(procMount, sysMount, tmpMount, runMount)
}

// mountAll mounts each of mounts, making its mount point when it can.
func mountAll(mounts ...mount) error {
	for _, m := range mounts {
		if err := os.MkdirAll(m.target, 0o755); err != nil && !os.IsExist(err) { //nolint:gosec // system mount points every guest user traverses
			// A read-only root cannot grow new directories; the builder is
			// expected to have created them.
			return fmt.Errorf("%s: %w", m.target, err)
		}
		if err := unix.Mount(m.source, m.target, m.fstype, m.flags, m.data); err != nil {
			return fmt.Errorf("mount %s: %w", m.target, err)
		}
	}
	return nil
}

// mountRoot makes a sandbox's disk the writable top of its image, moves the
// guest into that root, and mounts what a shell expects to find there.
func mountRoot(hostname string) error {
	if err := unix.Mount("tmpfs", stage, "tmpfs", unix.MS_NOSUID|unix.MS_NODEV, "mode=755"); err != nil {
		return fmt.Errorf("mount %s: %w", stage, err)
	}
	data, root := stage+"/disk", stage+"/root"
	for _, dir := range []string{data, root} {
		if err := os.Mkdir(dir, 0o755); err != nil { //nolint:gosec // mount points
			return err
		}
	}
	if err := unix.Mount(diskDevice, data, "ext4", unix.MS_NOATIME, ""); err != nil {
		return fmt.Errorf("mount %s: %w", diskDevice, err)
	}
	upper, work := data+"/upper", data+"/work"
	for _, dir := range []string{upper, work} {
		if err := os.MkdirAll(dir, 0o755); err != nil { //nolint:gosec // the root directory of the guest
			return err
		}
	}
	var err error
	if disk, err = os.Open(data); err != nil {
		return err
	}
	if err := unix.Mount("overlay", root, "overlay", 0, "lowerdir=/,upperdir="+upper+",workdir="+work+overlayFeatures); err != nil {
		return fmt.Errorf("mount overlay: %w", err)
	}
	if err := enter(root); err != nil {
		return err
	}
	if err := mountAll(procMount, sysMount, runMount); err != nil {
		return err
	}
	// A guest kernel without these still runs commands, just not terminals.
	_ = mountAll(ptsMount, shmMount)
	for link, target := range devLinks {
		_ = os.Symlink(target, link)
	}
	// The image's /tmp is on the disk here, and may be one the builder made.
	_ = os.Chmod("/tmp", os.ModeSticky|os.ModePerm) //nolint:gosec // /tmp is world-writable
	if hostname != "" {
		_ = unix.Sethostname([]byte(hostname))
	}
	// A link into /run dangles until its directory is made again.
	if target, err := os.Readlink(resolvConf); err == nil {
		if !filepath.IsAbs(target) {
			target = filepath.Join(filepath.Dir(resolvConf), target)
		}
		_ = os.MkdirAll(filepath.Dir(target), 0o755) //nolint:gosec // traversed by every guest user
	}
	if f, err := os.OpenFile(resolvConf, os.O_CREATE|os.O_WRONLY, 0o644); err == nil { //nolint:gosec // read by every guest user
		_ = f.Close()
	}
	useKernelDNS()
	return nil
}

// freezeDisk flushes the disk and holds it still, as clean as an unmount.
func freezeDisk() error {
	if disk == nil {
		return nil
	}
	return unix.IoctlSetInt(int(disk.Fd()), fifreeze, 0) //nolint:gosec // a file descriptor fits an int
}

// useKernelDNS makes the dns servers the host gave the kernel, listed in
// /proc/net/pnp in resolv.conf format, the guest's resolv.conf. A guest
// without network, or an image without /etc/resolv.conf, keeps its own.
func useKernelDNS() {
	pnp, err := os.ReadFile("/proc/net/pnp")
	if err != nil || !bytes.Contains(pnp, []byte("nameserver")) {
		return
	}
	_ = unix.Mount("/proc/net/pnp", resolvConf, "", unix.MS_BIND, "")
}

// overlayLayers makes the layer drive the top of the root filesystem: the
// drive and the image are the lower directories of a read-only overlay,
// which becomes the root. Everything is staged on a tmpfs that the old root
// takes with it when it is detached. Without the drive the root is the
// image alone.
func overlayLayers() error {
	if _, err := os.Stat(layersDevice); errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err := unix.Mount("tmpfs", stage, "tmpfs", unix.MS_NOSUID|unix.MS_NODEV, "mode=755"); err != nil {
		return fmt.Errorf("mount %s: %w", stage, err)
	}
	lower, root := stage+"/layers", stage+"/root"
	for _, dir := range []string{lower, root} {
		if err := os.Mkdir(dir, 0o755); err != nil { //nolint:gosec // mount points
			return err
		}
	}
	if err := unix.Mount(layersDevice, lower, "ext4", unix.MS_RDONLY|unix.MS_NODEV, ""); err != nil {
		return fmt.Errorf("mount %s: %w", layersDevice, err)
	}
	if err := unix.Mount("overlay", root, "overlay", unix.MS_RDONLY, "lowerdir="+lower+":/"); err != nil {
		return fmt.Errorf("mount overlay: %w", err)
	}
	return enter(root)
}

// enter makes root the guest's root filesystem and detaches the old one.
func enter(root string) error {
	// Move the kernel's devtmpfs into the new root.
	if err := unix.Mount("/dev", root+"/dev", "", unix.MS_MOVE, ""); err != nil {
		return fmt.Errorf("move /dev: %w", err)
	}
	// pivot_root with the new root as put_old needs no scratch directory in
	// the read-only overlay; the old root is then detached from under it.
	if err := unix.Chdir(root); err != nil {
		return err
	}
	if err := unix.PivotRoot(".", "."); err != nil {
		return fmt.Errorf("pivot_root: %w", err)
	}
	if err := unix.Unmount(".", unix.MNT_DETACH); err != nil {
		return fmt.Errorf("detach old root: %w", err)
	}
	return unix.Chdir("/")
}

func listenVsock(port uint32) (net.Listener, error) {
	return vsock.Listen(port, nil)
}
