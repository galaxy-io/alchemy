package main

import (
	"fmt"
	"io"
	"os"
	"time"

	"connectrpc.com/connect"
	"github.com/spf13/cobra"
	"golang.org/x/term"

	sandboxesv1 "github.com/galaxy-io/alchemy/api/sandboxes/v1"
)

// exitStatus ends the process with a command's own exit code, saying nothing.
type exitStatus int

func (e exitStatus) Error() string { return fmt.Sprintf("exit status %d", int(e)) }

func (a *cliApp) sandboxExecCommand() *cobra.Command {
	var (
		request sandboxesv1.ExecRequest
		timeout time.Duration
	)
	cmd := &cobra.Command{
		Use:   "exec <sandbox> -- <command> [args...]",
		Short: "Run one command in a sandbox",
		Long:  "Run one command in a sandbox and exit with its exit code. Piped input is the command's stdin.",
		Args:  cobra.MinimumNArgs(2),
		RunE: func(cmd *cobra.Command, args []string) error {
			id, err := a.sandboxID(cmd, args[0])
			if err != nil {
				return err
			}
			request.SandboxId, request.Command, request.TimeoutMs = id, args[1:], timeout.Milliseconds()
			if request.Stdin, err = a.pipedInput(); err != nil {
				return err
			}
			stream, err := a.sandboxes.Exec(cmd.Context(), connect.NewRequest(&request))
			if err != nil {
				return err
			}
			defer func() { _ = stream.Close() }()
			for stream.Receive() {
				switch event := stream.Msg().GetEvent().(type) {
				case *sandboxesv1.ExecResponse_Stdout:
					_, err = a.stdout.Write(event.Stdout)
				case *sandboxesv1.ExecResponse_Stderr:
					_, err = a.statusWriter().Write(event.Stderr)
				case *sandboxesv1.ExecResponse_Result:
					if code := event.Result.GetExitCode(); code != 0 {
						return exitStatus(code)
					}
				}
				if err != nil {
					return err
				}
			}
			return stream.Err()
		},
	}
	cmd.Flags().DurationVar(&timeout, "timeout", 0, "Kill the command after `DURATION`, such as 30s")
	cmd.Flags().StringVar(&request.WorkingDir, "workdir", "", "Run in `DIR` instead of the image's working directory")
	cmd.Flags().StringToStringVar(&request.Env, "env", nil, "Set `KEY=VALUE` for the command, repeatable")
	return cmd
}

// pipedInput reads stdin to its end when it is not a terminal.
func (a *cliApp) pipedInput() ([]byte, error) {
	if file, ok := a.stdin.(*os.File); ok && term.IsTerminal(int(file.Fd())) { //nolint:gosec // a file descriptor fits an int
		return nil, nil
	}
	return io.ReadAll(a.stdin)
}
