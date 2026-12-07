package main

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"os/signal"
	"syscall"
	"time"

	"connectrpc.com/connect"
	"github.com/spf13/cobra"
	"golang.org/x/term"

	sandboxesv1 "github.com/galaxy-io/alchemy/api/sandboxes/v1"
)

const (
	// shellInputBytes is the most one WriteShell call types.
	shellInputBytes = 4096
	// endOfInput is what Ctrl-D types.
	endOfInput = 0x04
	// shellInputGrace is how long a session that takes no more input has to end by itself.
	shellInputGrace = 2 * time.Second
)

func (a *cliApp) sandboxShellCommand() *cobra.Command {
	var request sandboxesv1.OpenShellRequest
	cmd := &cobra.Command{
		Use:   "shell <sandbox> [-- command [args...]]",
		Short: "Open a terminal in a sandbox",
		Long:  "Open a terminal in a sandbox, on a login shell unless a command is given, and exit with its exit code.",
		Args:  cobra.MinimumNArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			id, err := a.sandboxID(cmd, args[0])
			if err != nil {
				return err
			}
			input, ok := a.stdin.(*os.File)
			if !ok {
				return errors.New("a terminal session needs the process's own stdin")
			}
			request.SandboxId, request.Command, request.Term = id, args[1:], os.Getenv("TERM")
			return a.shell(cmd.Context(), &request, input)
		},
	}
	cmd.Flags().StringVar(&request.WorkingDir, "workdir", "", "Start in `DIR` instead of the image's working directory")
	cmd.Flags().StringToStringVar(&request.Env, "env", nil, "Set `KEY=VALUE` for the session, repeatable")
	return cmd
}

// shell runs one terminal session: what is typed goes to the sandbox, what
// its terminal prints comes back, and the window's size follows the local one.
func (a *cliApp) shell(ctx context.Context, request *sandboxesv1.OpenShellRequest, input *os.File) error {
	ctx, cancel := context.WithCancelCause(ctx)
	defer cancel(nil)
	fd := int(input.Fd()) //nolint:gosec // a file descriptor fits an int
	if cols, rows, err := term.GetSize(fd); err == nil {
		request.Cols, request.Rows = uint32(cols), uint32(rows) //nolint:gosec // a window's size is small
	}
	stream, err := a.sandboxes.OpenShell(ctx, connect.NewRequest(request))
	if err != nil {
		return err
	}
	defer func() { _ = stream.Close() }()
	if !stream.Receive() {
		return stream.Err()
	}
	session := stream.Msg().GetStarted().GetSessionId()

	// Raw mode hands every key to the sandbox, Ctrl-C included.
	if term.IsTerminal(fd) {
		saved, err := term.MakeRaw(fd)
		if err != nil {
			return err
		}
		defer func() { _ = term.Restore(fd, saved) }()
	}
	go func() {
		err := a.typeInto(ctx, request.GetSandboxId(), session, input)
		if err == nil {
			return
		}
		// A session that had ended reports its result first.
		select {
		case <-ctx.Done():
		case <-time.After(shellInputGrace):
			cancel(fmt.Errorf("send input to the sandbox: %w", err))
		}
	}()
	go a.followWindow(ctx, request.GetSandboxId(), session, fd)

	for stream.Receive() {
		switch event := stream.Msg().GetEvent().(type) {
		case *sandboxesv1.OpenShellResponse_Output:
			if _, err := a.stdout.Write(event.Output); err != nil {
				return err
			}
		case *sandboxesv1.OpenShellResponse_Result:
			if code := event.Result.GetExitCode(); code != 0 {
				return exitStatus(code)
			}
		}
	}
	// A session ended from here says why.
	if cause := context.Cause(ctx); cause != nil && !errors.Is(cause, context.Canceled) {
		return cause
	}
	return stream.Err()
}

// typeInto sends what is typed, one call at a time so it arrives in order.
// It returns once input ends, with what stopped it short of that.
func (a *cliApp) typeInto(ctx context.Context, sandboxID, session string, input *os.File) error {
	write := func(data []byte) error {
		_, err := a.sandboxes.WriteShell(ctx, connect.NewRequest(&sandboxesv1.WriteShellRequest{SandboxId: sandboxID, SessionId: session, Data: data}))
		return err
	}
	buf := make([]byte, shellInputBytes)
	end := []byte{endOfInput}
	for {
		n, err := input.Read(buf)
		if n > 0 {
			if werr := write(buf[:n]); werr != nil {
				return werr
			}
			// A line left open takes one Ctrl-D to send and one more to end.
			end = end[:1]
			if !bytes.HasSuffix(buf[:n], []byte("\n")) {
				end = append(end, endOfInput)
			}
		}
		if errors.Is(err, io.EOF) {
			// Input that ends, ends the terminal's too, as Ctrl-D does.
			return write(end)
		}
		if err != nil {
			return err
		}
	}
}

// followWindow resizes the session's terminal whenever the local one is.
func (a *cliApp) followWindow(ctx context.Context, sandboxID, session string, fd int) {
	resized := make(chan os.Signal, 1)
	signal.Notify(resized, syscall.SIGWINCH)
	defer signal.Stop(resized)
	for {
		select {
		case <-ctx.Done():
			return
		case <-resized:
		}
		cols, rows, err := term.GetSize(fd)
		if err != nil {
			continue
		}
		_, _ = a.sandboxes.ResizeShell(ctx, connect.NewRequest(&sandboxesv1.ResizeShellRequest{
			SandboxId: sandboxID, SessionId: session,
			Cols: uint32(cols), Rows: uint32(rows), //nolint:gosec // a window's size is small
		}))
	}
}
