package guestfs

import (
	"errors"
	"fmt"
	"io"
	"os"
	"strconv"
	"strings"
)

// GuestDirs are the directories every rootfs has for init: the mount points
// it mounts over and the supervisor's directory.
var GuestDirs = []string{"dev", "proc", "sys", "tmp", "run", "sbin"}

// SupervisorPath is where the supervisor lives inside every rootfs; the
// kernel is told to start it as init.
const SupervisorPath = "/sbin/supervisor"

// maxAccountFileBytes bounds the passwd or group file addEntry reads.
const maxAccountFileBytes = 1 << 20

// InstallSupervisor adds the mount points init needs, the supervisor from
// bin, and user with uid to an extracted image. The image is untrusted, so
// every write goes through an os.Root: a symlink in the image that points
// outside it, such as sbin -> /etc, fails the build instead of escaping.
func InstallSupervisor(dir, bin, user string, uid int) error {
	root, err := os.OpenRoot(dir)
	if err != nil {
		return err
	}
	defer func() { _ = root.Close() }()
	for _, mount := range GuestDirs {
		if err := root.MkdirAll(mount, 0o755); err != nil { //nolint:gosec // guest filesystem; mount points must be world-searchable
			return err
		}
	}
	// Remove does not follow a final symlink, so whatever the image had at
	// this path goes, and O_EXCL makes the file below a new one.
	name := strings.TrimPrefix(SupervisorPath, "/")
	if err := root.Remove(name); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	in, err := os.Open(bin) //nolint:gosec // the supervisor binary
	if err != nil {
		return err
	}
	defer func() { _ = in.Close() }()
	out, err := root.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o755)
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
	id := strconv.Itoa(uid)
	if err := addEntry(root, "etc/passwd", user+":x:"+id+":"+id+":"+user+":/tmp:/sbin/nologin"); err != nil {
		return err
	}
	return addEntry(root, "etc/group", user+":x:"+id+":")
}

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

// CheckLayers rejects extracted layers that would shadow what the guest
// takes from the image once the drive is laid over it: the supervisor, and
// the directories init mounts over. Anything other than a directory at one
// of those paths hides the image's directory in the overlay.
func CheckLayers(dir string) error {
	root, err := os.OpenRoot(dir)
	if err != nil {
		return err
	}
	defer func() { _ = root.Close() }()
	for _, d := range GuestDirs {
		fi, err := root.Lstat(d)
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
	_, err = root.Lstat(strings.TrimPrefix(SupervisorPath, "/"))
	if err == nil {
		return fmt.Errorf("layers replace %s", SupervisorPath)
	}
	if !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return nil
}
