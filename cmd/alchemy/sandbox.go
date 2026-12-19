package main

import (
	"context"
	"fmt"
	"regexp"
	"time"

	"connectrpc.com/connect"
	"github.com/spf13/cobra"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	sandboxesv1 "github.com/galaxy-io/alchemy/api/sandboxes/v1"
	"github.com/galaxy-io/alchemy/cmd/internal/cli/interactive"
)

const (
	// sandboxPollInterval is how often create checks whether the sandbox runs yet.
	sandboxPollInterval = time.Second
	// idleNever is the --idle-timeout that keeps an idle sandbox running.
	idleNever = "never"
	// idleNeverMs is the idle_timeout_ms that asks for that.
	idleNeverMs = -1
)

// sandboxIDPattern tells a sandbox id from a sandbox name.
var sandboxIDPattern = regexp.MustCompile(`^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$`)

func (a *cliApp) sandboxCommand() *cobra.Command {
	cmd := a.targetGroup(&cobra.Command{
		Use:   sandboxGroup,
		Short: "Run sandboxes and work inside them",
		Args:  cobra.NoArgs,
	}, interactive.SectionMenu)
	cmd.AddCommand(
		a.sandboxListCommand(),
		a.sandboxCreateCommand(),
		a.sandboxGetCommand(),
		a.sandboxStartCommand(),
		a.sandboxStopCommand(),
		a.sandboxDeleteCommand(),
		a.sandboxExecCommand(),
		a.sandboxShellCommand(),
	)
	return cmd
}

// sandboxID is ref when it is an id, and otherwise the id of the sandbox named ref.
func (a *cliApp) sandboxID(cmd *cobra.Command, ref string) (string, error) {
	if sandboxIDPattern.MatchString(ref) {
		return ref, nil
	}
	res, err := a.sandboxes.ListSandboxes(cmd.Context(), connect.NewRequest(&sandboxesv1.ListSandboxesRequest{Search: ref}))
	if err != nil {
		return "", err
	}
	for _, sandbox := range res.Msg.GetSandboxes() {
		if sandbox.GetName() == ref {
			return sandbox.GetId(), nil
		}
	}
	return "", fmt.Errorf("no sandbox named %q", ref)
}

func (a *cliApp) sandboxListCommand() *cobra.Command {
	var page listPageFlags
	cmd := &cobra.Command{
		Use:     "list",
		Aliases: []string{"ls"},
		Short:   "List sandboxes",
		Args:    cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			pagination, err := page.request()
			if err != nil {
				return err
			}
			res, err := a.sandboxes.ListSandboxes(cmd.Context(), connect.NewRequest(&sandboxesv1.ListSandboxesRequest{Pagination: pagination}))
			if err != nil {
				return err
			}
			return a.text().Sandboxes(res.Msg.GetSandboxes(), res.Msg.GetPagination(), a.target.Name, page.continuation(a.commandLine("sandbox list")))
		},
	}
	page.add(cmd)
	return cmd
}

func (a *cliApp) sandboxCreateCommand() *cobra.Command {
	var (
		request sandboxesv1.CreateSandboxRequest
		vcpus   uint32
		memory  uint32
		egress  bool
		idle    string
	)
	cmd := &cobra.Command{
		Use:   "create",
		Short: "Create a sandbox and start it",
		Args:  cobra.NoArgs,
		RunE: func(cmd *cobra.Command, _ []string) error {
			request.Resources = &functionsv1.Resources{Vcpus: vcpus, MemoryMib: memory}
			if egress {
				request.Network = functionsv1.Network_NETWORK_EGRESS
			}
			switch idle {
			case "":
			case idleNever:
				request.IdleTimeoutMs = idleNeverMs
			default:
				timeout, err := time.ParseDuration(idle)
				if err != nil || timeout <= 0 {
					return fmt.Errorf("--idle-timeout %q is not a duration such as 30m, or %s", idle, idleNever)
				}
				request.IdleTimeoutMs = timeout.Milliseconds()
			}
			res, err := a.sandboxes.CreateSandbox(cmd.Context(), connect.NewRequest(&request))
			if err != nil {
				return err
			}
			sandbox, err := a.awaitSandbox(cmd.Context(), res.Msg.GetSandbox())
			if err != nil {
				return err
			}
			return a.text().Sandbox(sandbox)
		},
	}
	cmd.Flags().StringVar(&request.Name, "name", "", "Name the sandbox `NAME`")
	cmd.Flags().StringVar(&request.Image, "image", "", "Boot the OCI image `REF` instead of the default sandbox image")
	cmd.Flags().Uint32Var(&vcpus, "vcpus", 0, "Number of vCPUs")
	cmd.Flags().Uint32Var(&memory, "memory-mib", 0, "Memory in `MiB`")
	cmd.Flags().Uint32Var(&request.DiskMib, "disk-mib", 0, "Disk in `MiB`")
	cmd.Flags().BoolVar(&egress, "egress", false, "Let the sandbox reach the internet")
	cmd.Flags().StringToStringVar(&request.Env, "env", nil, "Set `KEY=VALUE` for every command, repeatable")
	cmd.Flags().StringVar(&idle, "idle-timeout", "", "Stop the sandbox once it is idle for `DURATION`, such as 30m, or "+idleNever)
	return cmd
}

// awaitSandbox polls sandbox until it runs, so the next command can use it.
func (a *cliApp) awaitSandbox(ctx context.Context, sandbox *sandboxesv1.Sandbox) (*sandboxesv1.Sandbox, error) {
	ticker := time.NewTicker(sandboxPollInterval)
	defer ticker.Stop()
	for sandbox.GetStatus() == sandboxesv1.SandboxStatus_SANDBOX_STATUS_STARTING {
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-ticker.C:
		}
		res, err := a.sandboxes.GetSandbox(ctx, connect.NewRequest(&sandboxesv1.GetSandboxRequest{Id: sandbox.GetId()}))
		if err != nil {
			return nil, err
		}
		sandbox = res.Msg.GetSandbox()
	}
	if sandbox.GetStatus() != sandboxesv1.SandboxStatus_SANDBOX_STATUS_RUNNING {
		return nil, fmt.Errorf("sandbox %s did not start: %s", sandbox.GetId(), sandbox.GetStatusMessage())
	}
	return sandbox, nil
}

func (a *cliApp) sandboxGetCommand() *cobra.Command {
	return &cobra.Command{
		Use:   "get <sandbox>",
		Short: "Show a sandbox",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			id, err := a.sandboxID(cmd, args[0])
			if err != nil {
				return err
			}
			res, err := a.sandboxes.GetSandbox(cmd.Context(), connect.NewRequest(&sandboxesv1.GetSandboxRequest{Id: id}))
			if err != nil {
				return err
			}
			return a.text().Sandbox(res.Msg.GetSandbox())
		},
	}
}

func (a *cliApp) sandboxStartCommand() *cobra.Command {
	return &cobra.Command{
		Use:   "start <sandbox>",
		Short: "Start a stopped sandbox on its disk",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			id, err := a.sandboxID(cmd, args[0])
			if err != nil {
				return err
			}
			res, err := a.sandboxes.StartSandbox(cmd.Context(), connect.NewRequest(&sandboxesv1.StartSandboxRequest{Id: id}))
			if err != nil {
				return err
			}
			return a.text().Sandbox(res.Msg.GetSandbox())
		},
	}
}

func (a *cliApp) sandboxStopCommand() *cobra.Command {
	return &cobra.Command{
		Use:   "stop <sandbox>",
		Short: "Stop a sandbox and keep its disk",
		Args:  cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			id, err := a.sandboxID(cmd, args[0])
			if err != nil {
				return err
			}
			res, err := a.sandboxes.StopSandbox(cmd.Context(), connect.NewRequest(&sandboxesv1.StopSandboxRequest{Id: id}))
			if err != nil {
				return err
			}
			return a.text().Sandbox(res.Msg.GetSandbox())
		},
	}
}

func (a *cliApp) sandboxDeleteCommand() *cobra.Command {
	var force bool
	cmd := &cobra.Command{
		Use:     "delete <sandbox>",
		Aliases: []string{"rm"},
		Short:   "Delete a sandbox and its disk",
		Args:    cobra.ExactArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			id, err := a.sandboxID(cmd, args[0])
			if err != nil {
				return err
			}
			if !force {
				ok, err := a.confirm(cmd.Context(), fmt.Sprintf("Delete sandbox %s and its disk?", args[0]))
				if err != nil || !ok {
					return err
				}
			}
			if _, err := a.sandboxes.DeleteSandbox(cmd.Context(), connect.NewRequest(&sandboxesv1.DeleteSandboxRequest{Id: id})); err != nil {
				return err
			}
			return printSuccess(a.statusWriter(), "Deleted sandbox "+args[0])
		},
	}
	cmd.Flags().BoolVar(&force, "force", false, "Delete without asking")
	return cmd
}
