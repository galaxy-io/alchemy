package bus

import (
	"strings"
	"testing"
)

func TestRedactURL(t *testing.T) {
	tests := []struct {
		name string
		in   string
		want string
	}{
		{"plain", "nats://nats:4222", "nats://nats:4222"},
		{"user and password", "nats://alice:secret@nats:4222", "nats://REDACTED@nats:4222"},
		{"token in userinfo", "nats://super-secret-token@nats:4222", "nats://REDACTED@nats:4222"},
		{"tls with creds", "tls://alice:secret@nats.example.com:4222", "tls://REDACTED@nats.example.com:4222"},
		{
			"comma separated list",
			"nats://u:p@n1:4222, tls://tok@n2:4222, nats://n3:4222",
			"nats://REDACTED@n1:4222,tls://REDACTED@n2:4222,nats://n3:4222",
		},
		{"malformed with credentials", "nats://u:p@bad host:4222", "nats://REDACTED@bad host:4222"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := RedactURL(tt.in)
			if got != tt.want {
				t.Errorf("RedactURL(%q) = %q, want %q", tt.in, got, tt.want)
			}
			for _, leak := range []string{"secret", "super-secret-token", "u:p"} {
				if strings.Contains(got, leak) {
					t.Errorf("RedactURL(%q) leaked %q in %q", tt.in, leak, got)
				}
			}
		})
	}
}

func TestOptionsValidate(t *testing.T) {
	tests := []struct {
		name    string
		opts    Options
		wantErr bool
	}{
		{"empty", Options{}, false},
		{"userpass", Options{User: "alchemy-server", Password: "pw"}, false},
		{"token", Options{Token: "tok"}, false},
		{"creds file", Options{CredsFile: "/etc/nats/server.creds"}, false},
		{"tls ca", Options{TLSCA: "/etc/nats/ca.crt"}, false},
		{"tls mtls", Options{TLSCA: "/etc/nats/ca.crt", TLSCert: "/etc/nats/tls.crt", TLSKey: "/etc/nats/tls.key"}, false},
		{"user without password", Options{User: "alchemy-server"}, true},
		{"password without user", Options{Password: "pw"}, true},
		{"cert without key", Options{TLSCert: "/etc/nats/tls.crt"}, true},
		{"key without cert", Options{TLSKey: "/etc/nats/tls.key"}, true},
		{"userpass and token", Options{User: "u", Password: "p", Token: "t"}, true},
		{"token and creds", Options{Token: "t", CredsFile: "/etc/nats/server.creds"}, true},
		{"missing nkey file", Options{NKeyFile: "/nonexistent/alchemy.nk"}, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := tt.opts.natsOptions()
			if (err != nil) != tt.wantErr {
				t.Errorf("natsOptions() err = %v, wantErr %v", err, tt.wantErr)
			}
		})
	}
}
