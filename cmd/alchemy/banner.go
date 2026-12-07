package main

import (
	"fmt"
	"runtime"
	"strings"

	"github.com/spf13/cobra"

	"github.com/galaxy-io/alchemy/cmd/internal/cli/style"
	"github.com/galaxy-io/alchemy/internal/version"
)

// banner is the one-line identity printed above every command.
func banner() string {
	return fmt.Sprintf("Alchemy CLI %s (Go %s)", version.Version, strings.TrimPrefix(runtime.Version(), "go"))
}

// showBanner skips commands whose output is consumed by other programs.
func showBanner(root *cobra.Command, args []string) bool {
	if len(args) == 0 {
		return true
	}
	switch args[0] {
	case "version", "completion", "__complete", "__completeNoDesc", "--version", "-v":
		return false
	}
	// Flags may come before the command, so the command tree finds it.
	cmd, _, _ := root.Find(args)
	// What exec and shell print is the sandbox's own.
	return !cmd.HasParent() || cmd.Parent().Name() != sandboxGroup || !sandboxPassthrough[cmd.Name()]
}

// sandboxGroup is the command the sandbox commands sit under.
const sandboxGroup = "sandbox"

// sandboxPassthrough are the sandbox commands that hand the terminal over.
var sandboxPassthrough = map[string]bool{"exec": true, "shell": true}

func (a *cliApp) printBanner(root *cobra.Command, args []string) error {
	if !showBanner(root, args) {
		return nil
	}
	_, err := fmt.Fprintln(a.statusWriter(), style.New(a.statusWriter()).Label(banner()))
	return err
}
