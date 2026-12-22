package server

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"connectrpc.com/connect"
	"github.com/coder/websocket"
	"google.golang.org/protobuf/encoding/protojson"

	"github.com/galaxy-io/latchkey"
	latchkeyv1 "github.com/galaxy-io/latchkey/api/latchkey/v1"
	"github.com/galaxy-io/modules/identity"
	access "github.com/galaxy-io/modules/latchkey"

	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
	"github.com/galaxy-io/alchemy/api/host/v1/hostv1connect"
	sandboxesv1 "github.com/galaxy-io/alchemy/api/sandboxes/v1"
	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
)

const (
	testTenant    = "tenant"
	testSandbox   = "sandbox"
	testSession   = "session"
	testExitCode  = 7
	testStall     = "stall"
	testShellWait = 5 * time.Second
	testRecheck   = 5 * time.Millisecond
)

var errShellTest = errors.New("sandbox is stopped")

// echoHost prints what is typed, and exits on "exit".
type echoHost struct {
	hostv1connect.UnimplementedHostServiceHandler
	typed   chan []byte
	opened  chan *supervisorv1.OpenShellRequest
	resized chan *supervisorv1.ResizeShellRequest
	closed  chan struct{}
	stalled chan struct{}
	openErr error
}

func (h *echoHost) OpenShell(ctx context.Context, req *connect.Request[hostv1.OpenShellRequest], stream *connect.ServerStream[hostv1.OpenShellResponse]) error {
	if h.openErr != nil {
		return h.openErr
	}
	defer close(h.closed)
	h.opened <- req.Msg.GetShell()
	send := func(event *supervisorv1.OpenShellResponse) error {
		return stream.Send(&hostv1.OpenShellResponse{Event: event})
	}
	if err := send(&supervisorv1.OpenShellResponse{Event: &supervisorv1.OpenShellResponse_Started{Started: &supervisorv1.ShellStarted{SessionId: testSession}}}); err != nil {
		return err
	}
	for {
		select {
		case <-ctx.Done():
			return ctx.Err()
		case data := <-h.typed:
			if string(data) == "exit" {
				return send(&supervisorv1.OpenShellResponse{Event: &supervisorv1.OpenShellResponse_Result{Result: &supervisorv1.ExecResult{ExitCode: testExitCode}}})
			}
			if err := send(&supervisorv1.OpenShellResponse{Event: &supervisorv1.OpenShellResponse_Output{Output: data}}); err != nil {
				return err
			}
		}
	}
}

func (h *echoHost) WriteShell(ctx context.Context, req *connect.Request[hostv1.WriteShellRequest]) (*connect.Response[hostv1.WriteShellResponse], error) {
	if string(req.Msg.GetWrite().GetData()) == testStall {
		close(h.stalled)
		<-ctx.Done()
		return nil, ctx.Err()
	}
	h.typed <- req.Msg.GetWrite().GetData()
	return connect.NewResponse(&hostv1.WriteShellResponse{}), nil
}

func (h *echoHost) ResizeShell(_ context.Context, req *connect.Request[hostv1.ResizeShellRequest]) (*connect.Response[hostv1.ResizeShellResponse], error) {
	h.resized <- req.Msg.GetResize()
	return connect.NewResponse(&hostv1.ResizeShellResponse{}), nil
}

// shellServer serves ShellSocket for a sandbox on host, with access unchecked.
func shellServer(t *testing.T, host *echoHost) string {
	t.Helper()
	reg, err := NewLatchkeyRegistration("0.0.0")
	if err != nil {
		t.Fatal(err)
	}
	off, err := reg.Interceptor(latchkey.ModeOff, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	return shellServerAs(t, host, &Service{latchkey: off}, identity.Caller{})
}

// shellServerAs serves ShellSocket to caller, with svc's access checked again
// every few milliseconds.
func shellServerAs(t *testing.T, host *echoHost, svc *Service, caller identity.Caller) string {
	t.Helper()
	svc.log = slog.New(slog.DiscardHandler)
	host.typed = make(chan []byte, 1)
	host.opened = make(chan *supervisorv1.OpenShellRequest, 1)
	host.resized = make(chan *supervisorv1.ResizeShellRequest, 1)
	host.closed = make(chan struct{})
	host.stalled = make(chan struct{})

	protocols := new(http.Protocols)
	protocols.SetUnencryptedHTTP2(true)
	hostMux := http.NewServeMux()
	hostMux.Handle(hostv1connect.NewHostServiceHandler(host))
	hostSrv := httptest.NewUnstartedServer(hostMux)
	hostSrv.Config.Protocols = protocols
	hostSrv.Start()
	t.Cleanup(hostSrv.Close)

	caller.Tenant = testTenant
	sandboxes := &SandboxesService{svc: svc, recheck: testRecheck, streams: hostStreams(), routes: map[shellRouteKey]shellRoute{
		{tenant: testTenant, sandbox: testSandbox}: {addr: hostSrv.Listener.Addr().String(), expires: time.Now().Add(time.Minute)},
	}}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /sandboxes/{id}/shell", func(w http.ResponseWriter, r *http.Request) {
		sandboxes.ShellSocket(w, r.WithContext(identity.WithCaller(r.Context(), caller)))
	})
	srv := httptest.NewServer(mux)
	t.Cleanup(srv.Close)
	return srv.URL + "/sandboxes/" + testSandbox + "/shell?rows=40&cols=120"
}

func dialShell(ctx context.Context, t *testing.T, url string) *websocket.Conn {
	t.Helper()
	conn, resp, err := websocket.Dial(ctx, url, nil)
	if err != nil {
		t.Fatal(err)
	}
	if resp.Body != nil {
		_ = resp.Body.Close()
	}
	t.Cleanup(func() { _ = conn.CloseNow() })
	return conn
}

func readShellEvent(ctx context.Context, t *testing.T, conn *websocket.Conn) *sandboxesv1.OpenShellResponse {
	t.Helper()
	kind, data, err := conn.Read(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if kind != websocket.MessageText {
		t.Fatalf("got a binary message %q, want text", data)
	}
	var event sandboxesv1.OpenShellResponse
	if err := protojson.Unmarshal(data, &event); err != nil {
		t.Fatal(err)
	}
	return &event
}

func TestShellSocket(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), testShellWait)
	defer cancel()
	host := &echoHost{}
	conn := dialShell(ctx, t, shellServer(t, host))

	if opened := <-host.opened; opened.GetRows() != 40 || opened.GetCols() != 120 {
		t.Errorf("opened at %d by %d, want 40 by 120", opened.GetRows(), opened.GetCols())
	}
	if got := readShellEvent(ctx, t, conn).GetStarted().GetSessionId(); got != testSession {
		t.Errorf("session = %q, want %q", got, testSession)
	}

	for _, key := range []string{"l", "s", "\r"} {
		if err := conn.Write(ctx, websocket.MessageBinary, []byte(key)); err != nil {
			t.Fatal(err)
		}
	}
	var printed string
	for len(printed) < len("ls\r") {
		kind, data, err := conn.Read(ctx)
		if err != nil {
			t.Fatal(err)
		}
		if kind != websocket.MessageBinary {
			t.Fatalf("got a text message %q, want binary", data)
		}
		printed += string(data)
	}
	if printed != "ls\r" {
		t.Errorf("printed %q, want %q", printed, "ls\r")
	}

	if err := conn.Write(ctx, websocket.MessageText, []byte(`{"rows":50,"cols":132}`)); err != nil {
		t.Fatal(err)
	}
	select {
	case resize := <-host.resized:
		if resize.GetSessionId() != testSession || resize.GetRows() != 50 || resize.GetCols() != 132 {
			t.Errorf("resize = %v", resize)
		}
	case <-ctx.Done():
		t.Fatal("no resize")
	}

	if err := conn.Write(ctx, websocket.MessageBinary, []byte("exit")); err != nil {
		t.Fatal(err)
	}
	if got := readShellEvent(ctx, t, conn).GetResult().GetExitCode(); got != testExitCode {
		t.Errorf("exit code = %d, want %d", got, testExitCode)
	}
	if _, _, err := conn.Read(ctx); websocket.CloseStatus(err) != websocket.StatusNormalClosure {
		t.Errorf("closed with %v, want a normal closure", err)
	}
}

func TestShellSocketReadsWhileInputIsBlocked(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), testShellWait)
	defer cancel()
	host := &echoHost{}
	conn := dialShell(ctx, t, shellServer(t, host))
	readShellEvent(ctx, t, conn)
	if err := conn.Write(ctx, websocket.MessageBinary, []byte(testStall)); err != nil {
		t.Fatal(err)
	}
	select {
	case <-host.stalled:
	case <-ctx.Done():
		t.Fatal("the input never reached the host")
	}
	if err := conn.Write(ctx, websocket.MessageText, []byte(`{"rows":50,"cols":132}`)); err != nil {
		t.Fatal(err)
	}
	select {
	case <-host.resized:
	case <-ctx.Done():
		t.Fatal("blocked input stopped the socket from being read")
	}

	paste := make([]byte, maxShellWriteBytes)
	var err error
	for range maxShellPendingBytes/maxShellWriteBytes + 1 {
		if err = conn.Write(ctx, websocket.MessageBinary, paste); err != nil {
			break
		}
	}
	if _, _, err = conn.Read(ctx); websocket.CloseStatus(err) != websocket.StatusPolicyViolation {
		t.Errorf("closed with %v, want a policy violation", err)
	}
}

func TestShellSocketEndsSessionWhenBrowserLeaves(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), testShellWait)
	defer cancel()
	host := &echoHost{}
	conn := dialShell(ctx, t, shellServer(t, host))
	readShellEvent(ctx, t, conn)
	_ = conn.CloseNow()
	select {
	case <-host.closed:
	case <-ctx.Done():
		t.Fatal("the session outlived the browser")
	}
}

func TestShellSocketSaysWhyItFailed(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), testShellWait)
	defer cancel()
	host := &echoHost{openErr: connect.NewError(connect.CodeFailedPrecondition, errShellTest)}
	conn := dialShell(ctx, t, shellServer(t, host))
	_, _, err := conn.Read(ctx)
	if websocket.CloseStatus(err) != websocket.StatusInternalError || !strings.Contains(err.Error(), errShellTest.Error()) {
		t.Errorf("closed with %v, want the host's reason", err)
	}
}

func TestShellSocketRefusesOtherOrigins(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), testShellWait)
	defer cancel()
	_, resp, err := websocket.Dial(ctx, shellServer(t, &echoHost{}), &websocket.DialOptions{HTTPHeader: http.Header{"Origin": {"https://evil.example"}}})
	if err == nil {
		t.Fatal("a page of another origin opened a shell")
	}
	if resp == nil || resp.StatusCode != http.StatusForbidden {
		t.Errorf("response = %v, want 403", resp)
	}
}

// downLatchkey is a Latchkey that cannot be reached.
type downLatchkey struct{}

func (downLatchkey) CheckBatch(context.Context, *connect.Request[latchkeyv1.CheckBatchRequest]) (*connect.Response[latchkeyv1.CheckBatchResponse], error) {
	return nil, connect.NewError(connect.CodeUnavailable, errors.New("down"))
}

// A refused caller never reaches the sandbox, and neither does anyone while
// Latchkey is down.
func TestShellSocketRefusesBeforeReachingTheHost(t *testing.T) {
	denied, _, reg := enforced(t)
	down, err := reg.Interceptor(latchkey.ModeRemote, downLatchkey{}, access.Caller)
	if err != nil {
		t.Fatal(err)
	}
	for name, svc := range map[string]*Service{"denied": denied, "Latchkey down": {latchkey: down}} {
		t.Run(name, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(t.Context(), testShellWait)
			defer cancel()
			host := &echoHost{}
			conn := dialShell(ctx, t, shellServerAs(t, host, svc, identity.Caller{UserID: "alice", TenantExternalID: "acme"}))
			if _, _, err := conn.Read(ctx); websocket.CloseStatus(err) != websocket.StatusPolicyViolation {
				t.Errorf("closed with %v, want a policy violation", err)
			}
			select {
			case <-host.opened:
				t.Error("the shell reached the host")
			case <-time.After(10 * testRecheck):
			}
		})
	}
}

// An open terminal must close once its caller loses the sandbox.
func TestShellSocketClosesWhenAccessIsRevoked(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), testShellWait)
	defer cancel()
	svc, engine, _ := enforced(t)
	engine.Grant(t, "acme", "user:alice", sandboxKind, useAction, testSandbox)
	host := &echoHost{}
	conn := dialShell(ctx, t, shellServerAs(t, host, svc, identity.Caller{UserID: "alice", TenantExternalID: "acme"}))
	readShellEvent(ctx, t, conn)

	time.Sleep(5 * testRecheck)
	if err := conn.Write(ctx, websocket.MessageBinary, []byte("ls")); err != nil {
		t.Fatal(err)
	}
	if _, data, err := conn.Read(ctx); err != nil || string(data) != "ls" {
		t.Fatalf("with access: %q, %v", data, err)
	}

	engine.Revoke(t, "acme", "user:alice", sandboxKind, useAction, testSandbox)
	if _, _, err := conn.Read(ctx); websocket.CloseStatus(err) != websocket.StatusPolicyViolation {
		t.Errorf("closed with %v, want a policy violation", err)
	}
	select {
	case <-host.closed:
	case <-ctx.Done():
		t.Fatal("the session outlived its caller's access")
	}
}
