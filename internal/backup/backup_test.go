package backup

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"

	"github.com/klauspost/compress/zstd"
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

// restore rebuilds the disk a backup holds, checking every block's name.
func restore(t *testing.T, b *blob.Bucket, prefix string) []byte {
	t.Helper()
	raw, err := b.ReadAll(t.Context(), prefix+manifestName)
	if err != nil {
		t.Fatal(err)
	}
	var m Manifest
	if err := json.Unmarshal(raw, &m); err != nil {
		t.Fatal(err)
	}
	dec, err := zstd.NewReader(nil)
	if err != nil {
		t.Fatal(err)
	}
	defer dec.Close()
	var out []byte
	for i, name := range m.Blocks {
		size := min(m.BlockBytes, m.DiskBytes-int64(i)*m.BlockBytes)
		if name == "" {
			out = append(out, make([]byte, size)...)
			continue
		}
		packed, err := b.ReadAll(t.Context(), prefix+blocksDir+name)
		if err != nil {
			t.Fatal(err)
		}
		block, err := dec.DecodeAll(packed, nil)
		if err != nil {
			t.Fatal(err)
		}
		if sum := sha256.Sum256(block); hex.EncodeToString(sum[:]) != name || int64(len(block)) != size {
			t.Fatalf("block %d does not match its name or size", i)
		}
		out = append(out, block...)
	}
	return out
}

func TestSave(t *testing.T) {
	b := memblob.OpenBucket(nil)
	defer func() { _ = b.Close() }()
	prefix := Prefix("t1", "sb1")

	first := disk(t, []byte{1, 0, 2, 1}, 100)
	stats, err := Save(t.Context(), b, prefix, first)
	if err != nil {
		t.Fatal(err)
	}
	// Blocks 0 and 3 are the same, and block 1 is zeros.
	if stats.Blocks != 3 || stats.Uploaded != 3 {
		t.Fatalf("first save: %d blocks, %d uploaded, want 3 and 3", stats.Blocks, stats.Uploaded)
	}
	want, _ := os.ReadFile(first)
	if !bytes.Equal(restore(t, b, prefix), want) {
		t.Fatal("first backup does not restore to the disk")
	}

	second := disk(t, []byte{1, 0, 3, 1}, 100)
	stats, err = Save(t.Context(), b, prefix, second)
	if err != nil {
		t.Fatal(err)
	}
	if stats.Uploaded != 1 || stats.UploadedBytes != BlockBytes {
		t.Fatalf("second save uploaded %d blocks, %d bytes, want one block", stats.Uploaded, stats.UploadedBytes)
	}
	want, _ = os.ReadFile(second)
	if !bytes.Equal(restore(t, b, prefix), want) {
		t.Fatal("second backup does not restore to the disk")
	}
	blocks, err := list(t.Context(), b, prefix+blocksDir)
	if err != nil {
		t.Fatal(err)
	}
	if len(blocks) != 3 {
		t.Fatalf("%d blocks kept, want 3: the replaced one goes", len(blocks))
	}
}

func TestSaveCanceledKeepsLastBackup(t *testing.T) {
	b := memblob.OpenBucket(nil)
	defer func() { _ = b.Close() }()
	prefix := Prefix("t1", "sb1")
	first := disk(t, []byte{1, 2}, 0)
	if _, err := Save(t.Context(), b, prefix, first); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	if _, err := Save(ctx, b, prefix, disk(t, []byte{3, 4}, 0)); err == nil {
		t.Fatal("a canceled save reported a backup")
	}
	want, _ := os.ReadFile(first)
	if !bytes.Equal(restore(t, b, prefix), want) {
		t.Fatal("a canceled save changed the last backup")
	}
}

func TestRemove(t *testing.T) {
	b := memblob.OpenBucket(nil)
	defer func() { _ = b.Close() }()
	prefix, other := Prefix("t1", "sb1"), Prefix("t1", "sb10")
	for _, p := range []string{prefix, other} {
		if _, err := Save(t.Context(), b, p, disk(t, []byte{1}, 0)); err != nil {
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
}
