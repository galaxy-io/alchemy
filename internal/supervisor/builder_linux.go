package supervisor

import "golang.org/x/sys/unix"

// mountDrive mounts the output drive where nothing on it can run.
func mountDrive(dev, dir string) error {
	return unix.Mount(dev, dir, "ext4", unix.MS_NOSUID|unix.MS_NODEV|unix.MS_NOEXEC, "")
}

func unmountDrive(dir string) error { return unix.Unmount(dir, 0) }
