package supervisor

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"math"
	"os"
	"os/exec"
	"slices"
	"strings"
	"syscall"
	"time"

	"connectrpc.com/connect"

	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
)

const (
	defaultTerm = "xterm-256color"
	defaultRows = 24
	defaultCols = 80
	// shellReadBytes is the most output one event carries.
	shellReadBytes = 32 << 10
	shellIDBytes   = 8
	// hangupGrace is how long a hung-up session gets to exit before it is killed.
	hangupGrace = 2 * time.Second
)

// loginShells are tried in order by a session that names no command.
var loginShells = [][]string{{"bash", "-l"}, {"sh", "-l"}}

var errNoShell = errors.New("no such session")

// shell is one process on a terminal of its own.
type shell struct {
	id  string
	pty *os.File
	cmd *exec.Cmd
	// exited closes once the process has been waited on.
	exited chan struct{}
}

// OpenShell runs a process on a terminal, sending what the terminal prints
// as it comes and the exit code last. Ending the call hangs the terminal up.
func (s *Sandbox) OpenShell(ctx context.Context, req *connect.Request[supervisorv1.OpenShellRequest], stream *connect.ServerStream[supervisorv1.OpenShellResponse]) error {
	sh, err := s.startShell(req.Msg)
	if err != nil {
		return err
	}
	defer s.endShell(sh)
	waited := make(chan error, 1)
	go func() {
		err := sh.cmd.Wait()
		s.done(sh.cmd.Process.Pid)
		close(sh.exited)
		waited <- err
		// What a child left running holds open must not keep the session.
		time.Sleep(execWaitDelay)
		_ = sh.pty.Close()
	}()
	stopWatching := context.AfterFunc(ctx, sh.hangUp)
	defer stopWatching()

	send := func(msg *supervisorv1.OpenShellResponse) error { return stream.Send(msg) }
	if err := send(&supervisorv1.OpenShellResponse{Event: &supervisorv1.OpenShellResponse_Started{Started: &supervisorv1.ShellStarted{SessionId: sh.id}}}); err != nil {
		sh.hangUp()
	}
	buf := make([]byte, shellReadBytes)
	for {
		n, err := sh.pty.Read(buf)
		if n > 0 {
			if err := send(&supervisorv1.OpenShellResponse{Event: &supervisorv1.OpenShellResponse_Output{Output: slices.Clone(buf[:n])}}); err != nil {
				sh.hangUp()
				break
			}
		}
		// A terminal whose process is gone reads as an error.
		if err != nil {
			break
		}
	}
	err = <-waited
	if ctx.Err() != nil {
		return connect.NewError(connect.CodeCanceled, ctx.Err())
	}
	result := &supervisorv1.ExecResult{}
	var exitErr *exec.ExitError
	switch {
	case errors.As(err, &exitErr):
		result.ExitCode = exitCode(exitErr)
	case err != nil:
		return connect.NewError(connect.CodeInternal, fmt.Errorf("wait for session: %w", err))
	}
	return send(&supervisorv1.OpenShellResponse{Event: &supervisorv1.OpenShellResponse_Result{Result: result}})
}

// WriteShell types data into a session's terminal.
func (s *Sandbox) WriteShell(_ context.Context, req *connect.Request[supervisorv1.WriteShellRequest]) (*connect.Response[supervisorv1.WriteShellResponse], error) {
	sh, err := s.shell(req.Msg.GetSessionId())
	if err != nil {
		return nil, err
	}
	s.touch()
	if _, err := sh.pty.Write(req.Msg.GetData()); err != nil {
		return nil, connect.NewError(connect.CodeFailedPrecondition, fmt.Errorf("session has ended: %w", err))
	}
	return connect.NewResponse(&supervisorv1.WriteShellResponse{}), nil
}

// ResizeShell sets the window size of a session's terminal.
func (s *Sandbox) ResizeShell(_ context.Context, req *connect.Request[supervisorv1.ResizeShellRequest]) (*connect.Response[supervisorv1.ResizeShellResponse], error) {
	sh, err := s.shell(req.Msg.GetSessionId())
	if err != nil {
		return nil, err
	}
	if err := resizePTY(sh.pty, windowSide(req.Msg.GetRows(), defaultRows), windowSide(req.Msg.GetCols(), defaultCols)); err != nil {
		return nil, connect.NewError(connect.CodeFailedPrecondition, fmt.Errorf("session has ended: %w", err))
	}
	return connect.NewResponse(&supervisorv1.ResizeShellResponse{}), nil
}

// Stats reads what the guest uses right now.
func (s *Sandbox) Stats(context.Context, *connect.Request[supervisorv1.StatsRequest]) (*connect.Response[supervisorv1.StatsResponse], error) {
	stats, err := readStats()
	if err != nil {
		return nil, connect.NewError(connect.CodeInternal, err)
	}
	s.mu.Lock()
	stats.IdleMs = s.idleLocked().Milliseconds()
	s.mu.Unlock()
	return connect.NewResponse(stats), nil
}

// startShell opens a terminal and starts msg's process on it, in a session
// of its own with the terminal as its controlling one.
func (s *Sandbox) startShell(msg *supervisorv1.OpenShellRequest) (*shell, error) {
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
	term := msg.GetTerm()
	if term == "" {
		term = defaultTerm
	}
	env = append(env, "TERM="+term)
	argv := msg.GetArgv()
	if len(argv) == 0 {
		argv = loginShell(env)
	}
	raw := make([]byte, shellIDBytes)
	if _, err := rand.Read(raw); err != nil {
		return nil, connect.NewError(connect.CodeInternal, err)
	}
	master, slave, err := openPTY()
	if err != nil {
		return nil, connect.NewError(connect.CodeInternal, fmt.Errorf("open terminal: %w", err))
	}
	defer func() { _ = slave.Close() }()
	if err := resizePTY(master, windowSide(msg.GetRows(), defaultRows), windowSide(msg.GetCols(), defaultCols)); err != nil {
		_ = master.Close()
		return nil, connect.NewError(connect.CodeInternal, fmt.Errorf("size terminal: %w", err))
	}
	cmd := exec.Command(lookPath(argv[0], env), argv[1:]...) //nolint:gosec,noctx // running commands is the job, and the session ends it
	cmd.Env = env
	cmd.Dir = s.dir
	if dir := msg.GetWorkingDir(); dir != "" {
		cmd.Dir = dir
	}
	cmd.Stdin, cmd.Stdout, cmd.Stderr = slave, slave, slave
	cmd.SysProcAttr = &syscall.SysProcAttr{Setsid: true, Setctty: true}
	if err := cmd.Start(); err != nil {
		_ = master.Close()
		return nil, connect.NewError(connect.CodeInvalidArgument, fmt.Errorf("could not run %s: %w", argv[0], err))
	}
	s.running[cmd.Process.Pid] = true
	s.lastUsed = time.Now()
	sh := &shell{id: hex.EncodeToString(raw), pty: master, cmd: cmd, exited: make(chan struct{})}
	if s.shells == nil {
		s.shells = make(map[string]*shell)
	}
	s.shells[sh.id] = sh
	return sh, nil
}

// loginShell is the first of loginShells the image has, or the last.
func loginShell(env []string) []string {
	for _, argv := range loginShells {
		if strings.Contains(lookPath(argv[0], env), "/") {
			return argv
		}
	}
	return loginShells[len(loginShells)-1]
}

// windowSide is n as a terminal dimension, or fallback when n is zero.
func windowSide(n, fallback uint32) uint16 {
	if n == 0 {
		n = fallback
	}
	return uint16(min(n, math.MaxUint16)) //nolint:gosec // clamped
}

// shell returns the open session id.
func (s *Sandbox) shell(id string) (*shell, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if sh := s.shells[id]; sh != nil {
		return sh, nil
	}
	return nil, connect.NewError(connect.CodeNotFound, errNoShell)
}

// endShell forgets a session and closes its terminal.
func (s *Sandbox) endShell(sh *shell) {
	s.mu.Lock()
	delete(s.shells, sh.id)
	s.mu.Unlock()
	_ = sh.pty.Close()
}

// hangUp ends a session's processes as closing a terminal window does, and
// kills what is still there after hangupGrace.
func (sh *shell) hangUp() {
	pid := sh.cmd.Process.Pid
	_ = syscall.Kill(-pid, syscall.SIGHUP)
	_ = sh.pty.Close()
	go func() {
		select {
		case <-sh.exited:
		case <-time.After(hangupGrace):
			_ = syscall.Kill(-pid, syscall.SIGKILL)
		}
	}()
}
