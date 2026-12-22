package server

import (
	"context"
	"errors"
	"net/http"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"connectrpc.com/connect"
	"github.com/coder/websocket"
	"google.golang.org/protobuf/encoding/protojson"

	"github.com/galaxy-io/latchkey"
	latchkeyv1 "github.com/galaxy-io/latchkey/api/latchkey/v1"
	"github.com/galaxy-io/modules/identity"

	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
	"github.com/galaxy-io/alchemy/api/host/v1/hostv1connect"
	sandboxesv1 "github.com/galaxy-io/alchemy/api/sandboxes/v1"
	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
)

const (
	// shellPingInterval keeps proxies from closing an idle terminal.
	shellPingInterval = 25 * time.Second
	// shellPingTimeout is how long a browser has to answer a ping.
	shellPingTimeout = 10 * time.Second
	// maxShellPendingBytes is how much typed input waits for a busy shell.
	maxShellPendingBytes = 8 * maxShellWriteBytes
	// maxCloseReasonBytes is what the WebSocket protocol allows.
	maxCloseReasonBytes = 123
	// terminalSizeBits is the width of a terminal's rows and columns.
	terminalSizeBits = 16
)

// ShellSocket runs a login shell in a running sandbox over one WebSocket.
// Binary messages are what is typed and printed. Text messages are JSON: a
// ResizeShellRequest from the browser, and an OpenShellResponse to it. A
// browser hides why a WebSocket was refused, so a caller who may not use the
// sandbox is let in and told why as the socket closes, at once or on losing
// access later.
func (a *SandboxesService) ShellSocket(w http.ResponseWriter, r *http.Request) {
	// Accept refuses pages of another origin, and answers the request itself.
	conn, err := websocket.Accept(w, r, nil)
	if err != nil {
		return
	}
	defer func() { _ = conn.CloseNow() }()
	conn.SetReadLimit(maxShellWriteBytes)

	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()
	id := r.PathValue("id")
	mayUse := func(ctx context.Context) (bool, error) {
		allowed, err := a.svc.latchkey.Allowed(ctx, []latchkey.Check{{Kind: sandboxKind, Action: latchkeyv1.Action_ACTION_USE, ResourceID: id}})
		return err == nil && allowed[0], err
	}
	refuse := func(err error) {
		caller, _ := identity.CallerFrom(ctx)
		a.svc.log.Info("refused a shell", "sandbox_id", id, "tenant", caller.TenantExternalID, "user", caller.UserID, "service", caller.Service, "err", err)
		_ = conn.Close(websocket.StatusPolicyViolation, closeReason(err))
	}
	allowed, err := mayUse(ctx)
	if err == nil && !allowed {
		err = errNoAccess
	}
	if err != nil {
		refuse(err)
		return
	}
	go func() {
		if err := watchAccess(ctx, a.recheck, mayUse); err != nil {
			refuse(err)
			cancel()
		}
	}()
	if err := a.relayShell(ctx, cancel, conn, id, r.URL.Query()); err != nil {
		_ = conn.Close(websocket.StatusInternalError, closeReason(err))
		return
	}
	_ = conn.Close(websocket.StatusNormalClosure, "")
}

// relayShell opens the session on the sandbox's host and relays it until
// either side ends. It calls cancel when the browser goes away.
func (a *SandboxesService) relayShell(ctx context.Context, cancel context.CancelFunc, conn *websocket.Conn, sandboxID string, query url.Values) error {
	host, err := a.shellHost(ctx, sandboxID)
	if err != nil {
		return err
	}
	events, err := host.OpenShell(ctx, connect.NewRequest(&hostv1.OpenShellRequest{
		SandboxId: sandboxID,
		Shell:     &supervisorv1.OpenShellRequest{Rows: terminalSize(query, "rows"), Cols: terminalSize(query, "cols")},
	}))
	if err != nil {
		return err
	}
	defer func() { _ = events.Close() }()
	for events.Receive() {
		event := shellEvent(events.Msg().GetEvent())
		if event == nil {
			continue
		}
		if err := sendShellEvent(ctx, conn, event); err != nil {
			return err
		}
		if started := event.GetStarted(); started != nil {
			input := &shellInput{ready: make(chan struct{}, 1)}
			go func() {
				if err := writeShell(ctx, input, host, sandboxID, started.GetSessionId()); err != nil {
					_ = conn.Close(websocket.StatusInternalError, closeReason(err))
					cancel()
				}
			}()
			go func() {
				defer cancel()
				readShell(ctx, conn, input, host, sandboxID, started.GetSessionId())
			}()
			go func() {
				defer cancel()
				pingShell(ctx, conn)
			}()
		}
	}
	return events.Err()
}

func sendShellEvent(ctx context.Context, conn *websocket.Conn, event *sandboxesv1.OpenShellResponse) error {
	if output, ok := event.GetEvent().(*sandboxesv1.OpenShellResponse_Output); ok {
		return conn.Write(ctx, websocket.MessageBinary, output.Output)
	}
	body, err := protojson.Marshal(event)
	if err != nil {
		return err
	}
	return conn.Write(ctx, websocket.MessageText, body)
}

// shellInput holds what was typed until the shell takes it.
type shellInput struct {
	mu      sync.Mutex
	pending []byte
	ready   chan struct{}
}

// add reports whether data fit.
func (i *shellInput) add(data []byte) bool {
	i.mu.Lock()
	defer i.mu.Unlock()
	if len(i.pending)+len(data) > maxShellPendingBytes {
		return false
	}
	i.pending = append(i.pending, data...)
	select {
	case i.ready <- struct{}{}:
	default:
	}
	return true
}

func (i *shellInput) take() []byte {
	i.mu.Lock()
	defer i.mu.Unlock()
	data := i.pending
	i.pending = nil
	return data
}

// writeShell types input into the session, in order, until a write fails. That
// is no error when the session is over: the event stream brings its result.
func writeShell(ctx context.Context, input *shellInput, host hostv1connect.HostServiceClient, sandboxID, sessionID string) error {
	for {
		select {
		case <-ctx.Done():
			return nil
		case <-input.ready:
		}
		for data := range slices.Chunk(input.take(), maxShellWriteBytes) {
			_, err := host.WriteShell(ctx, connect.NewRequest(&hostv1.WriteShellRequest{
				SandboxId: sandboxID,
				Write:     &supervisorv1.WriteShellRequest{SessionId: sessionID, Data: data},
			}))
			switch code := connect.CodeOf(err); {
			case err == nil:
			case ctx.Err() != nil, code == connect.CodeNotFound, code == connect.CodeFailedPrecondition:
				return nil
			default:
				return err
			}
		}
	}
}

// readShell takes what the browser sends until it goes away. It never waits
// on the shell's input, which a busy program can block, so pings are answered.
func readShell(ctx context.Context, conn *websocket.Conn, input *shellInput, host hostv1connect.HostServiceClient, sandboxID, sessionID string) {
	for {
		kind, data, err := conn.Read(ctx)
		if err != nil {
			return
		}
		if kind == websocket.MessageBinary {
			if !input.add(data) {
				_ = conn.Close(websocket.StatusPolicyViolation, "the shell is not reading its input")
				return
			}
			continue
		}
		var resize sandboxesv1.ResizeShellRequest
		if err := protojson.Unmarshal(data, &resize); err != nil {
			_ = conn.Close(websocket.StatusInvalidFramePayloadData, "text messages must be a ResizeShellRequest")
			return
		}
		_, _ = host.ResizeShell(ctx, connect.NewRequest(&hostv1.ResizeShellRequest{
			SandboxId: sandboxID,
			Resize:    &supervisorv1.ResizeShellRequest{SessionId: sessionID, Rows: resize.GetRows(), Cols: resize.GetCols()},
		}))
	}
}

// pingShell returns once the browser stops answering.
func pingShell(ctx context.Context, conn *websocket.Conn) {
	ticker := time.NewTicker(shellPingInterval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
		pingCtx, cancel := context.WithTimeout(ctx, shellPingTimeout)
		err := conn.Ping(pingCtx)
		cancel()
		if err != nil {
			return
		}
	}
}

// terminalSize reads rows or cols. Anything invalid is zero, the default.
func terminalSize(query url.Values, key string) uint32 {
	size, err := strconv.ParseUint(query.Get(key), 10, terminalSizeBits)
	if err != nil {
		return 0
	}
	return uint32(size)
}

// closeReason is an error's message, cut to what a close frame holds.
func closeReason(err error) string {
	err = publicError(err)
	reason := err.Error()
	if cerr := new(connect.Error); errors.As(err, &cerr) {
		reason = cerr.Message()
	}
	if len(reason) > maxCloseReasonBytes {
		reason = reason[:maxCloseReasonBytes]
	}
	return strings.ToValidUTF8(reason, "")
}
