package supervisor

import (
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"testing"

	"github.com/klauspost/compress/zstd"
)

func digest(b []byte) string {
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

func TestArchiveDecompressesAndVerifies(t *testing.T) {
	plain := []byte("a tar archive, as far as this test cares")
	var gz bytes.Buffer
	w := gzip.NewWriter(&gz)
	_, _ = w.Write(plain)
	_ = w.Close()
	var zs bytes.Buffer
	zw, err := zstd.NewWriter(&zs)
	if err != nil {
		t.Fatal(err)
	}
	_, _ = zw.Write(plain)
	_ = zw.Close()

	for name, raw := range map[string][]byte{"plain": plain, "gzip": gz.Bytes(), "zstd": zs.Bytes()} {
		t.Run(name, func(t *testing.T) {
			a := &archive{raw: bytes.NewReader(raw), digest: digest(raw)}
			defer a.close()
			got, err := io.ReadAll(a)
			if err != nil {
				t.Fatal(err)
			}
			if !bytes.Equal(got, plain) {
				t.Fatalf("read %q", got)
			}
			if err := a.Verify(); err != nil {
				t.Fatal(err)
			}
		})
	}
}

func TestArchiveRejectsWrongDigest(t *testing.T) {
	a := &archive{raw: bytes.NewReader([]byte("tampered")), digest: digest([]byte("original"))}
	if _, err := io.ReadAll(a); err != nil {
		t.Fatal(err)
	}
	if err := a.Verify(); err == nil {
		t.Fatal("want a digest mismatch")
	}
}
