package guestfs

import (
	"archive/tar"
	"bytes"
	"context"
	"os"
	"path/filepath"
	"slices"
	"testing"
)

// layer is a tar archive of names; a name ending in / is a directory.
func layer(t *testing.T, names ...string) *bytes.Buffer {
	t.Helper()
	var buf bytes.Buffer
	tw := tar.NewWriter(&buf)
	for _, n := range names {
		hdr := &tar.Header{Name: n, Mode: 0o644, Typeflag: tar.TypeReg}
		if n[len(n)-1] == '/' {
			hdr.Mode, hdr.Typeflag = 0o755, tar.TypeDir
		}
		if err := tw.WriteHeader(hdr); err != nil {
			t.Fatal(err)
		}
	}
	if err := tw.Close(); err != nil {
		t.Fatal(err)
	}
	return &buf
}

// tree lists every path under dir.
func tree(t *testing.T, dir string) []string {
	t.Helper()
	var paths []string
	err := filepath.WalkDir(dir, func(p string, _ os.DirEntry, err error) error {
		if err != nil || p == dir {
			return err
		}
		rel, _ := filepath.Rel(dir, p)
		paths = append(paths, rel)
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	slices.Sort(paths)
	return paths
}

func TestExtractWhiteouts(t *testing.T) {
	lower := layer(t, "a/", "a/x", "a/y", "b/", "b/old/", "b/old/f", "c/", "c/keep")
	upper := layer(t, "a/.wh.x", "b/new/", "b/.wh..wh..opq", "b/new/g", "c/.wh.missing")
	dir := t.TempDir()
	if err := Extract(context.Background(), dir, LayersLimits, true, lower, upper); err != nil {
		t.Fatal(err)
	}
	want := []string{"a", "a/y", "b", "b/new", "b/new/g", "c", "c/keep"}
	if got := tree(t, dir); !slices.Equal(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
}

func TestExtractWithoutWhiteoutsKeepsMarkers(t *testing.T) {
	dir := t.TempDir()
	if err := Extract(context.Background(), dir, LayersLimits, false, layer(t, "a/", "a/.wh.x")); err != nil {
		t.Fatal(err)
	}
	if got, want := tree(t, dir), []string{"a", "a/.wh.x"}; !slices.Equal(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
}

func TestExtractCountsWhiteoutsAgainstEntries(t *testing.T) {
	err := Extract(context.Background(), t.TempDir(), Limits{Bytes: 1 << 20, Entries: 2}, true,
		layer(t, ".wh.a", ".wh.b", ".wh.c"))
	if err == nil {
		t.Fatal("want the entry limit to stop whiteouts")
	}
}

func TestExtractOpaqueKeepsFilesUnderExistingDirs(t *testing.T) {
	lower := layer(t, "a/", "a/b/", "a/b/old")
	upper := layer(t, "a/b/new", "a/.wh..wh..opq")
	dir := t.TempDir()
	if err := Extract(context.Background(), dir, LayersLimits, true, lower, upper); err != nil {
		t.Fatal(err)
	}
	want := []string{"a", "a/b", "a/b/new"}
	if got := tree(t, dir); !slices.Equal(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
}
