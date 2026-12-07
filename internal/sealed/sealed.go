// Package sealed encrypts secret values to one host, so the bus carries only ciphertext.
package sealed

import (
	"crypto/ecdh"
	"crypto/hpke"
	"crypto/rand"
	"encoding/binary"
	"errors"
	"fmt"

	"google.golang.org/protobuf/proto"

	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
)

// NonceSize is the byte length of a per-request nonce.
const NonceSize = 16

var (
	// ErrNoKey is a host that has sent no key to seal to.
	ErrNoKey = errors.New("host has sent no secrets key")
	// ErrBadNonce is a request whose nonce is missing or the wrong length.
	ErrBadNonce = errors.New("secrets request has no valid nonce")
)

// domain separates this HPKE key schedule from any other use.
const domain = "alchemy host secrets v1"

func kem() hpke.KEM   { return hpke.DHKEM(ecdh.X25519()) }
func kdf() hpke.KDF   { return hpke.HKDFSHA256() }
func aead() hpke.AEAD { return hpke.ChaCha20Poly1305() }

// Binding ties a sealed payload to the request that asked for it, so a
// captured reply cannot be replayed for another request, host, tenant,
// function or version.
type Binding struct {
	Host       string
	TenantID   string
	FunctionID string
	Version    int64
	Nonce      []byte
}

// info encodes b unambiguously as length-prefixed fields for the HPKE info parameter.
func (b Binding) info() ([]byte, error) {
	if len(b.Nonce) != NonceSize {
		return nil, ErrBadNonce
	}
	out := make([]byte, 0, len(domain)+len(b.Host)+len(b.TenantID)+len(b.FunctionID)+len(b.Nonce)+5*4+8)
	appendField := func(p []byte) {
		out = binary.BigEndian.AppendUint32(out, uint32(len(p))) //nolint:gosec // bounded request fields
		out = append(out, p...)
	}
	appendField([]byte(domain))
	appendField([]byte(b.Host))
	appendField([]byte(b.TenantID))
	appendField([]byte(b.FunctionID))
	out = binary.BigEndian.AppendUint64(out, uint64(b.Version)) //nolint:gosec // bit pattern preserved across seal and open
	appendField(b.Nonce)
	return out, nil
}

// NewNonce returns a fresh per-request nonce.
func NewNonce() ([]byte, error) {
	nonce := make([]byte, NonceSize)
	if _, err := rand.Read(nonce); err != nil {
		return nil, fmt.Errorf("generate secrets nonce: %w", err)
	}
	return nonce, nil
}

// Key is a host's key pair. The private half stays in the process that made it.
type Key struct{ private hpke.PrivateKey }

// NewKey generates a key pair.
func NewKey() (*Key, error) {
	private, err := kem().GenerateKey()
	if err != nil {
		return nil, fmt.Errorf("generate secrets key: %w", err)
	}
	return &Key{private: private}, nil
}

// Public is what a server seals to.
func (k *Key) Public() []byte { return k.private.PublicKey().Bytes() }

// Open decrypts values sealed to k for bind.
func (k *Key) Open(bind Binding, ciphertext []byte) (map[string]string, error) {
	info, err := bind.info()
	if err != nil {
		return nil, err
	}
	plain, err := hpke.Open(k.private, kdf(), aead(), info, ciphertext)
	if err != nil {
		return nil, fmt.Errorf("open sealed secrets: %w", err)
	}
	values := &hostv1.SecretValues{}
	if err := proto.Unmarshal(plain, values); err != nil {
		return nil, fmt.Errorf("open sealed secrets: %w", err)
	}
	return values.GetValues(), nil
}

// PublicKey is a host's public half, parsed once from its heartbeat.
type PublicKey struct{ key hpke.PublicKey }

// ParsePublic decodes a host's public key.
func ParsePublic(raw []byte) (*PublicKey, error) {
	if len(raw) == 0 {
		return nil, ErrNoKey
	}
	key, err := kem().NewPublicKey(raw)
	if err != nil {
		return nil, fmt.Errorf("secrets key: %w", err)
	}
	return &PublicKey{key: key}, nil
}

// Seal encrypts values to p, bound to bind.
func (p *PublicKey) Seal(bind Binding, values map[string]string) ([]byte, error) {
	if p == nil || p.key == nil {
		return nil, ErrNoKey
	}
	info, err := bind.info()
	if err != nil {
		return nil, err
	}
	plain, err := proto.Marshal(&hostv1.SecretValues{Values: values})
	if err != nil {
		return nil, err
	}
	return hpke.Seal(p.key, kdf(), aead(), info, plain)
}
