package supervisor

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"os/exec"
	"slices"
	"sort"
	"sync"
	"sync/atomic"
	"syscall"
	"time"

	"connectrpc.com/connect"

	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
	"github.com/galaxy-io/alchemy/api/supervisor/v1/supervisorv1connect"
)

const (
	// ModeArg is the kernel argument that picks the guest's mode.
	ModeArg = "alchemy_mode"
	// ModeSandbox is ModeArg's value for a sandbox.
	ModeSandbox = "sandbox"
	// execWaitDelay is how long a command's output stays open after it exits.
	execWaitDelay = time.Second
	// signalExitBase is what a shell adds to the signal that killed a command.
	signalExitBase = 128
)

// sandboxEnv is what a command gets when the image names neither.
var sandboxEnv = map[string]string{
	"PATH": "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
	"HOME": "/root",
}

// Sandbox runs commands side by side on one writable root filesystem.
type Sandbox struct {
	supervisorv1connect.UnimplementedSandboxServiceHandler

	// Root makes the disk the root filesystem. Nil outside a microVM.
	Root func(hostname string) error
	// Flush leaves the disk consistent on its drive. Nil outside a microVM.
	Flush func() error

	mu      sync.Mutex
	mounted bool
	stopped bool
	env     []string
	dir     string
	// running holds the pids Exec waits on, which the reaper leaves alone.
	running map[int]bool
	// execs holds the pids of commands, which keep the sandbox in use.
	execs map[int]bool
	// lastUsed is when the sandbox was last used.
	lastUsed time.Time
	// shells holds the open terminal sessions, by id.
	shells  map[string]*shell
	reaping sync.Once
	orphans chan struct{}
}

// Mount makes the disk the root and records the image's environment.
func (s *Sandbox) Mount(_ context.Context, req *connect.Request[supervisorv1.MountRequest]) (*connect.Response[supervisorv1.MountResponse], error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.mounted {
		return nil, connect.NewError(connect.CodeFailedPrecondition, errors.New("already mounted"))
	}
	if err := resume(req.Msg.GetHostTimeMs()); err != nil {
		return nil, connect.NewError(connect.CodeInternal, err)
	}
	if s.Root != nil {
		if err := s.Root(req.Msg.GetHostname()); err != nil {
			return nil, connect.NewError(connect.CodeInternal, fmt.Errorf("mount root: %w", err))
		}
	}
	env := make(map[string]string, len(sandboxEnv)+len(req.Msg.GetEnv()))
	for k, v := range sandboxEnv {
		env[k] = v
	}
	for k, v := range req.Msg.GetEnv() {
		env[k] = v
	}
	s.env = environ(env)
	s.dir = req.Msg.GetWorkingDir()
	s.running = make(map[int]bool)
	s.execs = make(map[int]bool)
	s.orphans = make(chan struct{}, 1)
	s.mounted = true
	s.lastUsed = time.Now()
	s.reaping.Do(func() {
		go s.reap()
		go s.watchBusy()
	})
	return connect.NewResponse(&supervisorv1.MountResponse{}), nil
}

// Exec runs one command, sending its output as it is written and its exit
// code last.
func (s *Sandbox) Exec(ctx context.Context, req *connect.Request[supervisorv1.ExecRequest], stream *connect.ServerStream[supervisorv1.ExecResponse]) error {
	msg := req.Msg
	if len(msg.GetArgv()) == 0 {
		return connect.NewError(connect.CodeInvalidArgument, errors.New("argv is required"))
	}
	runCtx := ctx
	if ms := msg.GetTimeoutMs(); ms > 0 {
		var cancel context.CancelFunc
		runCtx, cancel = context.WithTimeout(ctx, time.Duration(ms)*time.Millisecond)
		defer cancel()
	}

	out := &execStream{stream: stream}
	// Set once runCtx, not the command itself, ended the run.
	var killed atomic.Bool
	cmd, err := s.start(runCtx, msg, out, &killed)
	if err != nil {
		return err
	}
	err = cmd.Wait()
	s.done(cmd.Process.Pid)
	// A command that left a child holding its output open has still finished.
	if errors.Is(err, exec.ErrWaitDelay) {
		err = nil
	}

	result := &supervisorv1.ExecResult{}
	var exitErr *exec.ExitError
	switch {
	case ctx.Err() != nil:
		return connect.NewError(connect.CodeCanceled, ctx.Err())
	case killed.Load():
		result.TimedOut = true
		result.ExitCode = signalExitBase + int32(syscall.SIGKILL)
	case errors.As(err, &exitErr):
		result.ExitCode = exitCode(exitErr)
	case err != nil:
		return connect.NewError(connect.CodeInternal, fmt.Errorf("wait for %s: %w", msg.GetArgv()[0], err))
	}
	return out.send(&supervisorv1.ExecResponse{Event: &supervisorv1.ExecResponse_Result{Result: result}})
}

// start launches the command in a session of its own and records its pid.
// killed is set when ctx ends the command.
func (s *Sandbox) start(ctx context.Context, msg *supervisorv1.ExecRequest, out *execStream, killed *atomic.Bool) (*exec.Cmd, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	switch {
	case !s.mounted:
		return nil, connect.NewError(connect.CodeFailedPrecondition, errors.New("not mounted"))
	case s.stopped:
		return nil, connect.NewError(connect.CodeFailedPrecondition, errors.New("the sandbox is stopping"))
	}
	env := slices.Clone(s.env)
	for k, v := range msg.GetEnv() {
		env = append(env, k+"="+v)
	}
	argv := msg.GetArgv()
	cmd := exec.CommandContext(ctx, lookPath(argv[0], env), argv[1:]...) //nolint:gosec // running commands is the job
	cmd.Env = env
	cmd.Dir = s.dir
	if dir := msg.GetWorkingDir(); dir != "" {
		cmd.Dir = dir
	}
	cmd.Stdin = bytes.NewReader(msg.GetStdin())
	cmd.Stdout = execWriter{out: out, wrap: func(p []byte) *supervisorv1.ExecResponse {
		return &supervisorv1.ExecResponse{Event: &supervisorv1.ExecResponse_Stdout{Stdout: p}}
	}}
	cmd.Stderr = execWriter{out: out, wrap: func(p []byte) *supervisorv1.ExecResponse {
		return &supervisorv1.ExecResponse{Event: &supervisorv1.ExecResponse_Stderr{Stderr: p}}
	}}
	// A session of its own, so a timeout takes the command's children with it.
	cmd.SysProcAttr = &syscall.SysProcAttr{Setsid: true}
	cmd.Cancel = func() error {
		err := syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL)
		killed.Store(err == nil)
		return err
	}
	cmd.WaitDelay = execWaitDelay
	if err := cmd.Start(); err != nil {
		return nil, connect.NewError(connect.CodeInvalidArgument, fmt.Errorf("could not run %s: %w", argv[0], err))
	}
	s.running[cmd.Process.Pid] = true
	s.execs[cmd.Process.Pid] = true
	return cmd, nil
}

// touch notes that the sandbox was just used.
func (s *Sandbox) touch() {
	s.mu.Lock()
	s.touchLocked()
	s.mu.Unlock()
}

// touchLocked leaves a stopped sandbox idle, so a stop that was cut off is retried.
func (s *Sandbox) touchLocked() {
	if !s.stopped {
		s.lastUsed = time.Now()
	}
}

// idleLocked is how long the sandbox has gone unused. A running command
// keeps it in use, and an open terminal only while it is typed into.
func (s *Sandbox) idleLocked() time.Duration {
	if !s.mounted || len(s.execs) > 0 {
		return 0
	}
	return time.Since(s.lastUsed)
}

// done forgets a command Exec has waited on and has the reaper look again.
func (s *Sandbox) done(pid int) {
	s.mu.Lock()
	delete(s.running, pid)
	delete(s.execs, pid)
	s.touchLocked()
	s.mu.Unlock()
	select {
	case s.orphans <- struct{}{}:
	default:
	}
}

// Stop ends every process and flushes the disk. Later calls are refused.
// With if_idle_ms it leaves a sandbox used more recently than that alone.
func (s *Sandbox) Stop(_ context.Context, req *connect.Request[supervisorv1.StopRequest]) (*connect.Response[supervisorv1.StopResponse], error) {
	s.mu.Lock()
	if ms := req.Msg.GetIfIdleMs(); ms > 0 && !s.stopped && s.idleLocked().Milliseconds() < ms {
		s.mu.Unlock()
		return connect.NewResponse(&supervisorv1.StopResponse{Busy: true}), nil
	}
	s.stopped = true
	pids := make([]int, 0, len(s.running))
	for pid := range s.running {
		pids = append(pids, pid)
	}
	s.mu.Unlock()

	endAll(pids)
	if s.Flush != nil {
		if err := s.Flush(); err != nil {
			return nil, connect.NewError(connect.CodeInternal, fmt.Errorf("flush disk: %w", err))
		}
	}
	return connect.NewResponse(&supervisorv1.StopResponse{}), nil
}

// exitCode is the command's exit status, or 128 plus the signal that killed it.
func exitCode(err *exec.ExitError) int32 {
	if ws, ok := err.Sys().(syscall.WaitStatus); ok && ws.Signaled() {
		return signalExitBase + int32(ws.Signal()) //nolint:gosec // a signal number fits
	}
	return int32(err.ExitCode()) //nolint:gosec // an exit status fits
}

// environ is env as sorted KEY=value pairs.
func environ(env map[string]string) []string {
	out := make([]string, 0, len(env))
	for k, v := range env {
		out = append(out, k+"="+v)
	}
	sort.Strings(out)
	return out
}

// execStream serializes the sends of a command's two output pipes.
type execStream struct {
	mu     sync.Mutex
	stream *connect.ServerStream[supervisorv1.ExecResponse]
}

func (e *execStream) send(msg *supervisorv1.ExecResponse) error {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.stream.Send(msg)
}

// execWriter sends each write as one event of the stream.
type execWriter struct {
	out  *execStream
	wrap func([]byte) *supervisorv1.ExecResponse
}

func (w execWriter) Write(p []byte) (int, error) {
	if err := w.out.send(w.wrap(p)); err != nil {
		return 0, err
	}
	return len(p), nil
}
