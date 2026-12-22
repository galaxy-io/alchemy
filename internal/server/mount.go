package server

import (
	"net/http"

	"connectrpc.com/connect"

	"github.com/galaxy-io/latchkey"
	latchkeyv1 "github.com/galaxy-io/latchkey/api/latchkey/v1"
	"github.com/galaxy-io/modules/identity/auth/v1/authv1connect"

	"github.com/galaxy-io/alchemy/api/functions/v1/functionsv1connect"
	"github.com/galaxy-io/alchemy/api/metrics/v1/metricsv1connect"
	"github.com/galaxy-io/alchemy/api/sandboxes/v1/sandboxesv1connect"
	"github.com/galaxy-io/alchemy/internal/bus"
)

// Mount serves the public API on mux: the Connect services, Invoke and
// GetInvocation over plain HTTP, and sandbox terminals over WebSockets.
// interceptor authenticates every request, then Latchkey checks it.
func (s *Service) Mount(mux *http.ServeMux, auth authv1connect.AuthServiceHandler, interceptor *AuthInterceptor) error {
	// The read limit applies before the interceptors run, gzip included.
	opts := []connect.HandlerOption{
		connect.WithInterceptors(interceptor, ErrorInterceptor{}),
		connect.WithReadMaxBytes(bus.MaxRequestBytes),
	}
	sandboxes := s.NewSandboxesService()
	for _, err := range []error{
		latchkey.Handle(mux, s.latchkey, functionsv1connect.NewFunctionsServiceHandler, s, opts...),
		latchkey.Handle(mux, s.latchkey, metricsv1connect.NewMetricsServiceHandler, s.NewMetricsService(), opts...),
		latchkey.Handle(mux, s.latchkey, sandboxesv1connect.NewSandboxesServiceHandler, sandboxes, opts...),
		latchkey.Handle(mux, s.latchkey, authv1connect.NewAuthServiceHandler, auth, opts...),
		latchkey.HandleCallCheck(mux, s.latchkey, opts...),
	} {
		if err != nil {
			return err
		}
	}

	// Annotations cover Connect only, so each plain route repeats the
	// requirement of the procedure it stands for.
	for _, route := range []struct {
		pattern, procedure string
		kind               string
		action             latchkeyv1.Action
		id                 func(*http.Request) string // nil for read, which is checked on the tenant
		serve              http.HandlerFunc
	}{
		{
			pattern: "POST /functions/{function}/invoke", procedure: functionsv1connect.FunctionsServiceInvokeProcedure,
			kind: functionKind, action: latchkeyv1.Action_ACTION_INVOKE,
			id:    func(r *http.Request) string { return r.PathValue("function") },
			serve: s.InvokeHTTP,
		},
		{
			pattern: "GET /invocations/{id}", procedure: functionsv1connect.FunctionsServiceGetInvocationProcedure,
			kind: invocationKind, action: latchkeyv1.Action_ACTION_READ,
			serve: s.GetInvocationHTTP,
		},
		{
			pattern: "GET /sandboxes/{id}/shell", procedure: sandboxesv1connect.SandboxesServiceOpenShellProcedure,
			kind: sandboxKind, action: latchkeyv1.Action_ACTION_USE,
			id:    func(r *http.Request) string { return r.PathValue("id") },
			serve: sandboxes.ShellSocket,
		},
	} {
		checked, err := s.latchkey.HTTP(&latchkeyv1.Requirement{Kind: route.kind, Action: route.action}, route.id, route.serve)
		if err != nil {
			return err
		}
		mux.Handle(route.pattern, interceptor.Handler(route.procedure, checked))
	}
	return nil
}
