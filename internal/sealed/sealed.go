// Package sealed encrypts secret values to one host, so the bus carries only ciphertext.
package sealed

import (
	"crypto/ecdh"
	"crypto/hpke"
	"errors"
	"fmt"

	"google.golang.org/protobuf/proto"

	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
)

// ErrNoKey is a host that has sent no key to seal to.
var ErrNoKey = errors.New("host has sent no secrets key")

// info binds a sealed message to this use.
var info = []byte("alchemy host secrets v1")

func kem() hpke.KEM   { return hpke.DHKEM(ecdh.X25519()) }
func kdf() hpke.KDF   { return hpke.HKDFSHA256() }
func aead() hpke.AEAD { return hpke.ChaCha20Poly1305() }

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

// Open decrypts values sealed to k.
func (k *Key) Open(sealed []byte) (map[string]string, error) {
	plain, err := hpke.Open(k.private, kdf(), aead(), info, sealed)
	if err != nil {
		return nil, fmt.Errorf("open sealed secrets: %w", err)
	}
	values := &hostv1.SecretValues{}
	if err := proto.Unmarshal(plain, values); err != nil {
		return nil, fmt.Errorf("open sealed secrets: %w", err)
	}
	return values.GetValues(), nil
}

// Seal encrypts values to a host's public key.
func Seal(public []byte, values map[string]string) ([]byte, error) {
	if len(public) == 0 {
		return nil, ErrNoKey
	}
	key, err := kem().NewPublicKey(public)
	if err != nil {
		return nil, fmt.Errorf("secrets key: %w", err)
	}
	plain, err := proto.Marshal(&hostv1.SecretValues{Values: values})
	if err != nil {
		return nil, err
	}
	return hpke.Seal(key, kdf(), aead(), info, plain)
}
