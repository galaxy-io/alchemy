package server

import (
	"context"
	"errors"
	"fmt"
	"time"

	"connectrpc.com/connect"

	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
	"github.com/galaxy-io/alchemy/api/host/v1/hostv1connect"
	sandboxesv1 "github.com/galaxy-io/alchemy/api/sandboxes/v1"
	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
	"github.com/galaxy-io/alchemy/datastore/postgres/sqlcgen"
)

const (
	// shellRouteTTL is how long a sandbox's host is remembered between the
	// calls of a terminal session.
	shellRouteTTL = 5 * time.Second
	// maxShellWriteBytes caps what one WriteShell types, such as a paste.
	maxShellWriteBytes = 1 << 20
)

// shellRouteKey names one tenant's sandbox.
type shellRouteKey struct{ tenant, sandbox string }

// shellRoute is where a running sandbox's host serves streams.
type shellRoute struct {
	addr    string
	expires time.Time
}

// OpenShell runs a terminal session in a running sandbox, relaying the
// stream from the sandbox's host.
func (a *SandboxesService) OpenShell(ctx context.Context, req *connect.Request[sandboxesv1.OpenShellRequest], stream *connect.ServerStream[sandboxesv1.OpenShellResponse]) error {
	host, err := a.shellHost(ctx, req.Msg.GetSandboxId())
	if err != nil {
		return err
	}
	events, err := host.OpenShell(ctx, connect.NewRequest(&hostv1.OpenShellRequest{
		SandboxId: req.Msg.GetSandboxId(),
		Shell: &supervisorv1.OpenShellRequest{
			Argv:       req.Msg.GetCommand(),
			Env:        req.Msg.GetEnv(),
			WorkingDir: req.Msg.GetWorkingDir(),
			Rows:       req.Msg.GetRows(),
			Cols:       req.Msg.GetCols(),
			Term:       req.Msg.GetTerm(),
		},
	}))
	if err != nil {
		return err
	}
	defer func() { _ = events.Close() }()
	for events.Receive() {
		if out := shellEvent(events.Msg().GetEvent()); out != nil {
			if err := stream.Send(out); err != nil {
				return err
			}
		}
	}
	return events.Err()
}

// WriteShell types into a terminal session.
func (a *SandboxesService) WriteShell(ctx context.Context, req *connect.Request[sandboxesv1.WriteShellRequest]) (*connect.Response[sandboxesv1.WriteShellResponse], error) {
	if len(req.Msg.GetData()) > maxShellWriteBytes {
		return nil, connect.NewError(connect.CodeInvalidArgument, fmt.Errorf("data is over %d bytes", maxShellWriteBytes))
	}
	host, err := a.shellHost(ctx, req.Msg.GetSandboxId())
	if err != nil {
		return nil, err
	}
	if _, err := host.WriteShell(ctx, connect.NewRequest(&hostv1.WriteShellRequest{
		SandboxId: req.Msg.GetSandboxId(),
		Write:     &supervisorv1.WriteShellRequest{SessionId: req.Msg.GetSessionId(), Data: req.Msg.GetData()},
	})); err != nil {
		return nil, err
	}
	return connect.NewResponse(&sandboxesv1.WriteShellResponse{}), nil
}

// ResizeShell changes a terminal session's window size.
func (a *SandboxesService) ResizeShell(ctx context.Context, req *connect.Request[sandboxesv1.ResizeShellRequest]) (*connect.Response[sandboxesv1.ResizeShellResponse], error) {
	host, err := a.shellHost(ctx, req.Msg.GetSandboxId())
	if err != nil {
		return nil, err
	}
	if _, err := host.ResizeShell(ctx, connect.NewRequest(&hostv1.ResizeShellRequest{
		SandboxId: req.Msg.GetSandboxId(),
		Resize:    &supervisorv1.ResizeShellRequest{SessionId: req.Msg.GetSessionId(), Rows: req.Msg.GetRows(), Cols: req.Msg.GetCols()},
	})); err != nil {
		return nil, err
	}
	return connect.NewResponse(&sandboxesv1.ResizeShellResponse{}), nil
}

// shellHost is a client of the host that runs one of the request's tenant's
// sandboxes, read from the store at most once per shellRouteTTL.
func (a *SandboxesService) shellHost(ctx context.Context, sandboxID string) (hostv1connect.HostServiceClient, error) {
	tenant, err := tenantFromContext(ctx)
	if err != nil {
		return nil, err
	}
	key := shellRouteKey{tenant: tenant, sandbox: sandboxID}
	now := time.Now()
	a.routesMu.Lock()
	route, ok := a.routes[key]
	for k, r := range a.routes {
		if now.After(r.expires) {
			delete(a.routes, k)
		}
	}
	a.routesMu.Unlock()
	if !ok || now.After(route.expires) {
		row, err := a.sandbox(ctx, sandboxID)
		if err != nil {
			return nil, err
		}
		if row.Status != sqlcgen.SandboxStatusRunning {
			return nil, connect.NewError(connect.CodeFailedPrecondition, fmt.Errorf("sandbox is %s", row.Status))
		}
		addr := a.svc.streamAddr(row.Host)
		if addr == "" {
			return nil, connect.NewError(connect.CodeUnavailable, fmt.Errorf("host %s, which runs the sandbox, is not reachable", row.Host))
		}
		route = shellRoute{addr: addr, expires: now.Add(shellRouteTTL)}
		a.routesMu.Lock()
		a.routes[key] = route
		a.routesMu.Unlock()
	}
	if route.addr == "" {
		return nil, connect.NewError(connect.CodeUnavailable, errors.New("the sandbox's host is not reachable"))
	}
	return hostv1connect.NewHostServiceClient(a.streams, "http://"+route.addr), nil
}

// shellEvent is a guest's terminal event as the API's.
func shellEvent(ev *supervisorv1.OpenShellResponse) *sandboxesv1.OpenShellResponse {
	switch e := ev.GetEvent().(type) {
	case *supervisorv1.OpenShellResponse_Started:
		return &sandboxesv1.OpenShellResponse{Event: &sandboxesv1.OpenShellResponse_Started{Started: &sandboxesv1.ShellStarted{SessionId: e.Started.GetSessionId()}}}
	case *supervisorv1.OpenShellResponse_Output:
		return &sandboxesv1.OpenShellResponse{Event: &sandboxesv1.OpenShellResponse_Output{Output: e.Output}}
	case *supervisorv1.OpenShellResponse_Result:
		return &sandboxesv1.OpenShellResponse{Event: &sandboxesv1.OpenShellResponse_Result{Result: &sandboxesv1.ExecResult{
			ExitCode: e.Result.GetExitCode(),
			TimedOut: e.Result.GetTimedOut(),
		}}}
	}
	return nil
}
