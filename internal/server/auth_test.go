package server

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"connectrpc.com/connect"
	jose "github.com/go-jose/go-jose/v4"
	"github.com/go-jose/go-jose/v4/jwt"
	"google.golang.org/protobuf/types/known/emptypb"

	"github.com/galaxy-io/modules/identity"
	"github.com/galaxy-io/modules/identity/proxy"

	"github.com/galaxy-io/alchemy/api/functions/v1/functionsv1connect"
)

// proxyInterceptor returns an AuthInterceptor over a proxy provider that
// requires each assertion to name its procedure, and a function that signs
// assertions for user-1 in tenant-1. Both caches are seeded, so no store is
// needed.
func proxyInterceptor(t *testing.T) (*AuthInterceptor, func(rpc string) string) {
	t.Helper()
	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	keys := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_ = json.NewEncoder(w).Encode(jose.JSONWebKeySet{Keys: []jose.JSONWebKey{{Key: pub, KeyID: "k1", Algorithm: string(jose.EdDSA), Use: "sig"}}})
	}))
	t.Cleanup(keys.Close)
	const issuer = "https://edge.example"
	provider, err := proxy.New(t.Context(), proxy.Options{
		Gateway:    proxy.Issuer{URL: issuer, Keys: keys.URL},
		Audience:   "alchemy",
		Tenant:     "tenant-1",
		Procedures: true,
	})
	if err != nil {
		t.Fatal(err)
	}
	i := NewAuthInterceptor(provider, nil)
	i.tenants.Store("tenant-1", "t-1")
	i.users.Store(userKey{"t-1", "user-1"}, "u-1")

	signer, err := jose.NewSigner(jose.SigningKey{Algorithm: jose.EdDSA, Key: jose.JSONWebKey{Key: priv, KeyID: "k1"}}, (&jose.SignerOptions{}).WithType("JWT"))
	if err != nil {
		t.Fatal(err)
	}
	return i, func(rpc string) string {
		now := time.Now()
		raw, err := jwt.Signed(signer).Claims(jwt.Claims{
			Issuer:   issuer,
			Subject:  "user-1",
			Audience: jwt.Audience{"alchemy"},
			IssuedAt: jwt.NewNumericDate(now),
			Expiry:   jwt.NewNumericDate(now.Add(time.Minute)),
		}).Claims(map[string]any{"tenant": "tenant-1", "rpc": rpc}).Serialize()
		if err != nil {
			t.Fatal(err)
		}
		return raw
	}
}

// TestHandlerNamesItsProcedure checks a plain HTTP route accepts only an
// assertion signed for the procedure it stands for.
func TestHandlerNamesItsProcedure(t *testing.T) {
	i, sign := proxyInterceptor(t)
	const procedure = functionsv1connect.FunctionsServiceInvokeProcedure
	var caller identity.Caller
	h := i.Handler(procedure, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		caller, _ = identity.CallerFrom(r.Context())
		w.WriteHeader(http.StatusNoContent)
	}))
	call := func(rpc string) int {
		req := httptest.NewRequest(http.MethodPost, "/functions/f/invoke", http.NoBody)
		req.Header.Set(proxy.AssertionHeader, sign(rpc))
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec.Code
	}

	if code := call(procedure); code != http.StatusNoContent {
		t.Fatalf("assertion for the route's procedure: status %d", code)
	}
	if caller.Tenant != "t-1" || caller.ID != "u-1" {
		t.Fatalf("caller %+v, want tenant t-1 and user u-1", caller)
	}
	if code := call(functionsv1connect.FunctionsServiceDeleteFunctionProcedure); code != http.StatusUnauthorized {
		t.Fatalf("assertion for another procedure: status %d, want 401", code)
	}
}

// TestInterceptorNamesTheProcedure checks a Connect call accepts only an
// assertion signed for the procedure called.
func TestInterceptorNamesTheProcedure(t *testing.T) {
	i, sign := proxyInterceptor(t)
	const procedure = "/test.v1.Test/Ping"
	mux := http.NewServeMux()
	mux.Handle(procedure, connect.NewUnaryHandler(procedure,
		func(context.Context, *connect.Request[emptypb.Empty]) (*connect.Response[emptypb.Empty], error) {
			return connect.NewResponse(&emptypb.Empty{}), nil
		},
		connect.WithInterceptors(i),
	))
	srv := httptest.NewServer(mux)
	t.Cleanup(srv.Close)
	client := connect.NewClient[emptypb.Empty, emptypb.Empty](srv.Client(), srv.URL+procedure)
	call := func(rpc string) error {
		req := connect.NewRequest(&emptypb.Empty{})
		req.Header().Set(proxy.AssertionHeader, sign(rpc))
		_, err := client.CallUnary(t.Context(), req)
		return err
	}

	if err := call(procedure); err != nil {
		t.Fatalf("assertion for the procedure called: %v", err)
	}
	if err := call("/test.v1.Test/Other"); connect.CodeOf(err) != connect.CodeUnauthenticated {
		t.Fatalf("assertion for another procedure: err %v, want unauthenticated", err)
	}
}
