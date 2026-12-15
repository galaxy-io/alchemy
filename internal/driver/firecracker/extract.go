package firecracker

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

// extractLimits bounds what one drive's archives may unpack to.
type extractLimits struct {
	// bytes is the most file content, counted at full size even when sparse.
	bytes int64
	// entries is the most files, directories and links.
	entries int64
}

var (
	// rootfsLimits fit the largest images a function or sandbox should run.
	rootfsLimits = extractLimits{bytes: 16 << 30, entries: 1 << 20}
	// layersLimits fit an app's own source or compiled files.
	layersLimits = extractLimits{bytes: 2 << 30, entries: 1 << 18}
)

// defaultDirMode is for directories an archive implies but does not list.
const defaultDirMode = 0o755

// verifier is a stream that checks what it read once its archive ends.
type verifier interface {
	verify() error
}

// extract unpacks untrusted tar streams into dir in order, through an os.Root.
// It skips dev/, device nodes and FIFOs, and keeps modes with root as owner.
func extract(ctx context.Context, dir string, limits extractLimits, streams ...io.Reader) error {
	root, err := os.OpenRoot(dir)
	if err != nil {
		return err
	}
	defer func() { _ = root.Close() }()
	x := &extractor{root: root, limits: limits, dirs: map[string]bool{}}
	for _, s := range streams {
		if err := x.archive(ctx, s); err != nil {
			return err
		}
		if v, ok := s.(verifier); ok {
			if err := v.verify(); err != nil {
				return err
			}
		}
	}
	return nil
}

type extractor struct {
	root    *os.Root
	limits  extractLimits
	bytes   int64
	entries int64
	// dirs are paths known to be real directories, not links.
	dirs map[string]bool
}

func (x *extractor) archive(ctx context.Context, r io.Reader) error {
	tr := tar.NewReader(r)
	for {
		hdr, err := tr.Next()
		if errors.Is(err, io.EOF) {
			// A stream's error can follow its end markers, as the flattener's does.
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
		if x.entries > x.limits.entries {
			return fmt.Errorf("archives hold more than %d entries", x.limits.entries)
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
	switch hdr.Typeflag {
	case tar.TypeReg, tar.TypeGNUSparse, tar.TypeDir, tar.TypeSymlink, tar.TypeLink:
	default:
		return nil
	}
	if ok, err := x.parents(name); err != nil || !ok {
		return err
	}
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
	if x.bytes > x.limits.bytes {
		return fmt.Errorf("archives hold more than %d bytes", x.limits.bytes)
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
		if name[i] != '/' || x.dirs[name[:i]] {
			continue
		}
		p := name[:i]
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
