package main

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/galaxy-io/latchkey"
	access "github.com/galaxy-io/modules/latchkey"

	"github.com/galaxy-io/alchemy/ui"
)

func TestLatchkeyFromEnv(t *testing.T) {
	token := filepath.Join(t.TempDir(), "token")
	if err := os.WriteFile(token, []byte("t1\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	for name, tc := range map[string]struct {
		env  map[string]string
		mode latchkey.Mode
		// inLatchkey is whether roles live in Latchkey.
		inLatchkey bool
		err        string // part of the error, when it fails
	}{
		"no identity provider":            {mode: latchkey.ModeOff},
		"unset with an identity provider": {env: map[string]string{"AUTH_PROVIDER": "zitadel"}, mode: latchkey.ModeOff},
		"a mode with no identity provider": {
			env: map[string]string{"LATCHKEY_MODE": "remote", "LATCHKEY_ADDR": "http://latchkey", "LATCHKEY_TOKEN_FILE": token}, err: "identity provider",
		},
		"a misspelled mode": {env: map[string]string{"AUTH_PROVIDER": "zitadel", "LATCHKEY_MODE": "remot"}, err: "LATCHKEY_MODE"},
		"embedded":          {env: map[string]string{"AUTH_PROVIDER": "zitadel", "LATCHKEY_MODE": "embedded"}, err: "embedded"},
		"remote with no token": {
			env: map[string]string{"AUTH_PROVIDER": "zitadel", "LATCHKEY_MODE": "remote", "LATCHKEY_ADDR": "http://latchkey"}, err: "LATCHKEY_TOKEN_FILE",
		},
		"remote": {
			env:  map[string]string{"AUTH_PROVIDER": "proxy", "LATCHKEY_MODE": "remote", "LATCHKEY_ADDR": "http://latchkey", "LATCHKEY_TOKEN_FILE": token},
			mode: latchkey.ModeRemote, inLatchkey: true,
		},
	} {
		t.Run(name, func(t *testing.T) {
			for _, k := range []string{"AUTH_PROVIDER", "LATCHKEY_MODE", "LATCHKEY_ADDR", "LATCHKEY_TOKEN_FILE"} {
				t.Setenv(k, tc.env[k])
			}
			a, err := latchkeyFromEnv()
			if tc.err != "" {
				if err == nil || !strings.Contains(err.Error(), tc.err) {
					t.Fatalf("latchkeyFromEnv: %v, want an error naming %s", err, tc.err)
				}
				return
			}
			if err != nil {
				t.Fatal(err)
			}
			if _, inLatchkey := a.Roles.(access.Roles); a.Mode != tc.mode || inLatchkey != tc.inLatchkey {
				t.Errorf("mode %v, roles %T, want %v and in Latchkey %v", a.Mode, a.Roles, tc.mode, tc.inLatchkey)
			}
		})
	}
}

// The server takes no traffic until Latchkey has its kinds, since until then
// every check denies.
func TestReadyWaitsForLatchkey(t *testing.T) {
	var waiting error
	mux := http.NewServeMux()
	mountPublic(mux, func(context.Context) error { return waiting }, ui.Config{})
	status := func(path string) int {
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, http.NoBody))
		return rec.Code
	}
	if ready, live := status("/readyz"), status("/healthz"); ready != http.StatusNoContent || live != http.StatusNoContent {
		t.Fatalf("ready %d, live %d, want both 204", ready, live)
	}
	waiting = errors.New("no push has succeeded")
	if ready, live := status("/readyz"), status("/healthz"); ready != http.StatusServiceUnavailable || live != http.StatusNoContent {
		t.Fatalf("while waiting: ready %d, live %d, want 503 and 204", ready, live)
	}
}
