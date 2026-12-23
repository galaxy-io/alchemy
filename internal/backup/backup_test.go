package backup

import (
	"bytes"
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"gocloud.dev/blob"
	"gocloud.dev/blob/memblob"
)

// disk writes blocks, each filled with one byte, and a short tail.
func disk(t *testing.T, fill []byte, tail int) string {
	t.Helper()
	var data []byte
	for _, b := range fill {
		data = append(data, bytes.Repeat([]byte{b}, BlockBytes)...)
	}
	data = append(data, bytes.Repeat([]byte{7}, tail)...)
	file := filepath.Join(t.TempDir(), "disk.ext4")
	if err := os.WriteFile(file, data, 0o600); err != nil {
		t.Fatal(err)
	}
	return file
}

// restored is the disk the newest whole backup under prefix holds.
func restored(t *testing.T, b *blob.Bucket, prefix string) []byte {
	t.Helper()
	file := filepath.Join(t.TempDir(), "restored.ext4")
	if _, err := Restore(t.Context(), b, prefix, file); err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(file)
	if err != nil {
		t.Fatal(err)
	}
	return data
}

// save backs file up, a tick after any save before it.
func save(t *testing.T, b *blob.Bucket, prefix, file string) Stats {
	t.Helper()
	time.Sleep(2 * time.Millisecond)
	stats, err := Save(t.Context(), b, prefix, file, 0)
	if err != nil {
		t.Fatal(err)
	}
	return stats
}

func TestSave(t *testing.T) {
	b := memblob.OpenBucket(nil)
	defer func() { _ = b.Close() }()
	prefix := Prefix("t1", "sb1")

	first := disk(t, []byte{1, 0, 2, 1}, 100)
	stats := save(t, b, prefix, first)
	// Blocks 0 and 3 are the same, and block 1 is zeros.
	if stats.Blocks != 3 || stats.Uploaded != 3 {
		t.Fatalf("first save: %d blocks, %d uploaded, want 3 and 3", stats.Blocks, stats.Uploaded)
	}
	want, _ := os.ReadFile(first)
	if !bytes.Equal(restored(t, b, prefix), want) {
		t.Fatal("first backup does not restore to the disk")
	}

	second := disk(t, []byte{1, 0, 3, 1}, 100)
	stats = save(t, b, prefix, second)
	if stats.Uploaded != 1 || stats.UploadedBytes != BlockBytes {
		t.Fatalf("second save uploaded %d blocks, %d bytes, want one block", stats.Uploaded, stats.UploadedBytes)
	}
	want, _ = os.ReadFile(second)
	if !bytes.Equal(restored(t, b, prefix), want) {
		t.Fatal("second backup does not restore to the disk")
	}
	blocks, err := list(t.Context(), b, prefix+blocksDir)
	if err != nil {
		t.Fatal(err)
	}
	if len(blocks) != 4 {
		t.Fatalf("%d blocks kept, want 4: the first backup still needs the replaced one", len(blocks))
	}
}

func TestSaveKeepsNewestBackups(t *testing.T) {
	b := memblob.OpenBucket(nil)
	defer func() { _ = b.Close() }()
	prefix := Prefix("t1", "sb1")
	var last string
	for fill := byte(1); fill <= Kept+2; fill++ {
		last = disk(t, []byte{fill}, 0)
		save(t, b, prefix, last)
	}
	keys, err := manifests(t.Context(), b, prefix)
	if err != nil {
		t.Fatal(err)
	}
	blocks, err := list(t.Context(), b, prefix+blocksDir)
	if err != nil {
		t.Fatal(err)
	}
	if len(keys) != Kept || len(blocks) != Kept {
		t.Fatalf("%d backups and %d blocks kept, want %d of each", len(keys), len(blocks), Kept)
	}
	want, _ := os.ReadFile(last)
	if !bytes.Equal(restored(t, b, prefix), want) {
		t.Fatal("the newest backup does not restore to the last disk")
	}
	when, err := Latest(t.Context(), b, prefix)
	if err != nil || time.Since(when) > time.Minute || when != taken(keys[0]) {
		t.Fatalf("latest backup at %s, %v", when, err)
	}
}

func TestRestoreFallsBackToAnOlderBackup(t *testing.T) {
	b := memblob.OpenBucket(nil)
	defer func() { _ = b.Close() }()
	prefix := Prefix("t1", "sb1")
	older := disk(t, []byte{1}, 0)
	save(t, b, prefix, older)
	save(t, b, prefix, disk(t, []byte{2}, 0))
	keys, _ := manifests(t.Context(), b, prefix)
	newest, err := read(t.Context(), b, keys[0])
	if err != nil {
		t.Fatal(err)
	}
	if err := b.Delete(t.Context(), prefix+blocksDir+newest.Blocks[0]); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(t.TempDir(), "restored.ext4")
	when, err := Restore(t.Context(), b, prefix, file)
	if err != nil {
		t.Fatal(err)
	}
	got, _ := os.ReadFile(file)
	want, _ := os.ReadFile(older)
	if !bytes.Equal(got, want) || when != taken(keys[1]) {
		t.Fatal("restore did not fall back to the older backup")
	}
}

func TestRestoreWithoutABackup(t *testing.T) {
	b := memblob.OpenBucket(nil)
	defer func() { _ = b.Close() }()
	file := filepath.Join(t.TempDir(), "restored.ext4")
	if _, err := Restore(t.Context(), b, Prefix("t1", "none"), file); !errors.Is(err, ErrNone) {
		t.Fatalf("restore with no backup: %v", err)
	}
	if _, err := Latest(t.Context(), b, Prefix("t1", "none")); !errors.Is(err, ErrNone) {
		t.Fatalf("latest with no backup: %v", err)
	}
	if _, err := os.Stat(file); err == nil {
		t.Fatal("a failed restore left a disk")
	}
}

func TestSaveCanceledKeepsLastBackup(t *testing.T) {
	b := memblob.OpenBucket(nil)
	defer func() { _ = b.Close() }()
	prefix := Prefix("t1", "sb1")
	first := disk(t, []byte{1, 2}, 0)
	if _, err := Save(t.Context(), b, prefix, first, 0); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	if _, err := Save(ctx, b, prefix, disk(t, []byte{3, 4}, 0), 0); err == nil {
		t.Fatal("a canceled save reported a backup")
	}
	want, _ := os.ReadFile(first)
	if !bytes.Equal(restored(t, b, prefix), want) {
		t.Fatal("a canceled save changed the last backup")
	}
}

func TestRemove(t *testing.T) {
	b := memblob.OpenBucket(nil)
	defer func() { _ = b.Close() }()
	prefix, other := Prefix("t1", "sb1"), Prefix("t1", "sb10")
	for _, p := range []string{prefix, other} {
		if _, err := Save(t.Context(), b, p, disk(t, []byte{1}, 0), 0); err != nil {
			t.Fatal(err)
		}
	}
	if err := Remove(t.Context(), b, prefix); err != nil {
		t.Fatal(err)
	}
	if err := Remove(t.Context(), b, prefix); err != nil {
		t.Fatalf("removing a backup twice: %v", err)
	}
	left, err := list(t.Context(), b, "")
	if err != nil {
		t.Fatal(err)
	}
	if len(left) != 2 {
		t.Fatalf("%d objects left, want the other sandbox's manifest and block", len(left))
	}
	if _, err := Latest(t.Context(), b, prefix); !errors.Is(err, ErrNone) {
		t.Fatalf("a removed backup is still there: %v", err)
	}
}
