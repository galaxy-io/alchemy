// Package bus connects server and host binaries to NATS from environment variables.
package bus

import (
	"os"

	internalbus "github.com/galaxy-io/alchemy/internal/bus"
)

// DefaultURL is the local development NATS URL when NATS_URL is unset.
const DefaultURL = "nats://localhost:4223"

// FromEnv connects to NATS using NATS_URL and any configured auth or TLS
// variables, and returns the connection together with a redacted URL safe
// for logging.
func FromEnv(name string) (*internalbus.Bus, string, error) {
	url := os.Getenv("NATS_URL")
	if url == "" {
		url = DefaultURL
	}
	opts := internalbus.Options{
		User:      os.Getenv("NATS_USER"),
		Password:  os.Getenv("NATS_PASSWORD"),
		Token:     os.Getenv("NATS_TOKEN"),
		CredsFile: os.Getenv("NATS_CREDS_FILE"),
		NKeyFile:  os.Getenv("NATS_NKEY_FILE"),
		TLSCA:     os.Getenv("NATS_TLS_CA"),
		TLSCert:   os.Getenv("NATS_TLS_CERT"),
		TLSKey:    os.Getenv("NATS_TLS_KEY"),
	}
	b, err := internalbus.Connect(url, name, opts)
	if err != nil {
		return nil, "", err
	}
	return b, internalbus.RedactURL(url), nil
}
