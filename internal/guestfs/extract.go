// Package guestfs builds a guest's filesystems from untrusted archives: the
// bounded extractor and what every root filesystem needs for init.
package guestfs

import (
	"archive/tar"
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"strings"
)

// Limits bounds what one drive's archives may unpack to.
type Limits struct {
	// Bytes is the most file content, counted at full size even when sparse.
	Bytes int64
	// Entries is the most files, directories, links and whiteouts.
	Entries int64
}

var (
	// RootfsLimits fit the largest images a function or sandbox should run.
	RootfsLimits = Limits{Bytes: 16 << 30, Entries: 1 << 20}
	// LayersLimits fit an app's own source or compiled files.
	LayersLimits = Limits{Bytes: 2 << 30, Entries: 1 << 18}
)

// defaultDirMode is for directories an archive implies but does not list.
const defaultDirMode = 0o755

// OCI whiteouts: a file that hides a lower layer's path, or all of a
// directory's lower content.
const (
	whiteoutPrefix = ".wh."
	opaqueWhiteout = ".wh..wh..opq"
)

// Verifier is a stream that checks what it read once its archive ends.
type Verifier interface {
	Verify() error
}

// Extract unpacks untrusted tar streams into dir in order, through an os.Root.
// It skips dev/, device nodes and FIFOs, and keeps modes with root as owner.
// With whiteouts, each stream is an image layer whose OCI whiteouts remove
// what the streams before it unpacked.
func Extract(ctx context.Context, dir string, limits Limits, whiteouts bool, streams ...io.Reader) error {
	root, err := os.OpenRoot(dir)
	if err != nil {
		return err
	}
	defer func() { _ = root.Close() }()
	x := &extractor{root: root, limits: limits, whiteouts: whiteouts, dirs: map[string]bool{}}
	for _, s := range streams {
		if whiteouts {
			x.layer = map[string]bool{}
			// Each image layer gets the limits. The drive the image is
			// flattened into bounds what they leave in all.
			x.bytes, x.entries = 0, 0
		}
		if err := x.archive(ctx, s); err != nil {
			return err
		}
		if v, ok := s.(Verifier); ok {
			if err := v.Verify(); err != nil {
				return err
			}
		}
	}
	return nil
}

type extractor struct {
	root      *os.Root
	limits    Limits
	whiteouts bool
	bytes     int64
	entries   int64
	// dirs are paths known to be real directories, not links.
	dirs map[string]bool
	// layer are the paths the current layer made, which an opaque
	// whiteout in it keeps.
	layer map[string]bool
}

func (x *extractor) archive(ctx context.Context, r io.Reader) error {
	tr := tar.NewReader(r)
	for {
		hdr, err := tr.Next()
		if errors.Is(err, io.EOF) {
			// A stream's error can follow its end markers, as a flattener's does.
			_, err := io.Copy(io.Discard, r)
			return err
		}
		if err != nil {
			return err
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		x.entries++
		if x.entries > x.limits.Entries {
			return fmt.Errorf("archives hold more than %d entries", x.limits.Entries)
		}
		if err := x.entry(hdr, tr); err != nil {
			return fmt.Errorf("%s: %w", hdr.Name, err)
		}
	}
}

func (x *extractor) entry(hdr *tar.Header, body io.Reader) error {
	name := entryPath(hdr.Name)
	if name == "" || strings.HasPrefix(name, "dev/") {
		return nil
	}
	if x.whiteouts {
		if dir, base := path.Split(name); strings.HasPrefix(base, whiteoutPrefix) {
			return x.whiteout(strings.TrimSuffix(dir, "/"), base)
		}
	}
	switch hdr.Typeflag {
	case tar.TypeReg, tar.TypeGNUSparse, tar.TypeDir, tar.TypeSymlink, tar.TypeLink:
	default:
		return nil
	}
	if ok, err := x.parents(name); err != nil || !ok {
		return err
	}
	x.made(name)
	mode := hdr.FileInfo().Mode()
	if hdr.Typeflag == tar.TypeDir {
		return x.dir(name, mode)
	}
	if x.dirs[name] {
		// The directory and everything cached under it go.
		clear(x.dirs)
	}
	if err := x.root.RemoveAll(name); err != nil {
		return err
	}
	switch hdr.Typeflag {
	case tar.TypeSymlink:
		return x.root.Symlink(hdr.Linkname, name)
	case tar.TypeLink:
		target := entryPath(hdr.Linkname)
		if target == "" {
			return errors.New("hard link to the root")
		}
		return x.root.Link(target, name)
	}
	x.bytes += hdr.Size
	if x.bytes > x.limits.Bytes {
		return fmt.Errorf("archives hold more than %d bytes", x.limits.Bytes)
	}
	f, err := x.root.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	if _, err := io.Copy(f, body); err != nil {
		_ = f.Close()
		return err
	}
	if err := f.Close(); err != nil {
		return err
	}
	if err := x.root.Chmod(name, fileMode(mode)); err != nil {
		return err
	}
	// Caches keyed on mtime, such as Python's, stay valid.
	return x.root.Chtimes(name, hdr.ModTime, hdr.ModTime)
}

// made records that the current layer put name in place.
func (x *extractor) made(name string) {
	if x.layer != nil {
		x.layer[name] = true
	}
}

// whiteout removes what lower layers put at dir/base's target, or under dir
// for an opaque whiteout, keeping what this layer made.
func (x *extractor) whiteout(dir, base string) error {
	clear(x.dirs)
	// Under a link or file, as in an overlay, there is nothing to remove.
	if ok, err := x.realDir(dir); err != nil || !ok {
		return err
	}
	if base == opaqueWhiteout {
		return x.opaque(dir)
	}
	target := path.Join(dir, strings.TrimPrefix(base, whiteoutPrefix))
	if target == "" || target == "." || x.layer[target] {
		return nil
	}
	return x.root.RemoveAll(target)
}

// realDir reports whether dir and every directory above it is a real
// directory, so removing under it never follows a link.
func (x *extractor) realDir(dir string) (bool, error) {
	for p := dir; p != "" && p != "."; p = path.Dir(p) {
		fi, err := x.root.Lstat(p)
		if errors.Is(err, os.ErrNotExist) {
			return false, nil
		}
		if err != nil {
			return false, err
		}
		if !fi.IsDir() {
			return false, nil
		}
	}
	return true, nil
}

// opaque removes everything under dir that the current layer did not make.
func (x *extractor) opaque(dir string) error {
	open := dir
	if open == "" {
		open = "."
	}
	fi, err := x.root.Lstat(open)
	if errors.Is(err, os.ErrNotExist) || (err == nil && !fi.IsDir()) {
		return nil
	}
	if err != nil {
		return err
	}
	d, err := x.root.Open(open)
	if err != nil {
		return err
	}
	names, err := d.Readdirnames(-1)
	_ = d.Close()
	if err != nil {
		return err
	}
	for _, n := range names {
		child := path.Join(dir, n)
		if !x.layer[child] {
			if err := x.root.RemoveAll(child); err != nil {
				return err
			}
			continue
		}
		if fi, err := x.root.Lstat(child); err == nil && fi.IsDir() {
			if err := x.opaque(child); err != nil {
				return err
			}
		}
	}
	return nil
}

// dir makes name a directory with mode, replacing whatever else is there.
func (x *extractor) dir(name string, mode os.FileMode) error {
	if !x.dirs[name] {
		fi, err := x.root.Lstat(name)
		switch {
		case err == nil && !fi.IsDir():
			if err := x.root.Remove(name); err != nil {
				return err
			}
			if err := x.root.Mkdir(name, defaultDirMode); err != nil {
				return err
			}
		case errors.Is(err, os.ErrNotExist):
			if err := x.root.Mkdir(name, defaultDirMode); err != nil {
				return err
			}
		case err != nil:
			return err
		}
		x.dirs[name] = true
	}
	return x.root.Chmod(name, fileMode(mode))
}

// parents makes missing directories above name. It reports false when one is
// a link or file, which hides name in the final filesystem as in an overlay.
func (x *extractor) parents(name string) (bool, error) {
	for i := range len(name) {
		if name[i] != '/' {
			continue
		}
		p := name[:i]
		if !x.dirs[p] {
			fi, err := x.root.Lstat(p)
			switch {
			case errors.Is(err, os.ErrNotExist):
				if err := x.root.Mkdir(p, defaultDirMode); err != nil {
					return false, err
				}
			case err != nil:
				return false, err
			case !fi.IsDir():
				return false, nil
			}
			x.dirs[p] = true
		}
		// The layer has this directory, so its own opaque whiteout keeps it.
		x.made(p)
	}
	return true, nil
}

// fileMode is the permission, setuid, setgid and sticky bits of mode.
func fileMode(mode os.FileMode) os.FileMode {
	return mode & (os.ModePerm | os.ModeSetuid | os.ModeSetgid | os.ModeSticky)
}

// entryPath is an archive name under the root, "" for the root itself.
// Cleaning it as an absolute path drops any .. that would climb out.
func entryPath(name string) string {
	return strings.TrimPrefix(path.Clean("/"+name), "/")
}
