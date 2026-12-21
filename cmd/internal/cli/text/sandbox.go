package text

import (
	"fmt"
	"strconv"
	"time"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	sandboxesv1 "github.com/galaxy-io/alchemy/api/sandboxes/v1"
	"github.com/galaxy-io/alchemy/cmd/internal/cli/style"
)

const (
	sandboxStatusPrefix = "SANDBOX_STATUS_"
	networkPrefix       = "NETWORK_"
)

// SandboxColumns are the headings SandboxRows fill.
func SandboxColumns() []style.Column {
	return []style.Column{
		{Title: "ID", Role: style.RolePrimary},
		{Title: "Name"},
		{Title: statusLabel, Role: style.RoleStatus},
		{Title: "Image"},
		{Title: "Host", Role: style.RoleSecondary},
		{Title: "Created", Role: style.RoleSecondary},
	}
}

// SandboxRows formats sandboxes, one row each.
func SandboxRows(sandboxes []*sandboxesv1.Sandbox) [][]string {
	rows := make([][]string, 0, len(sandboxes))
	for _, sandbox := range sandboxes {
		rows = append(rows, []string{
			sandbox.GetId(), orDash(sandbox.GetName()), status(sandbox.GetStatus().String(), sandboxStatusPrefix),
			sandbox.GetImage(), orDash(sandbox.GetHost()), stamp(sandbox.GetCreatedAt()),
		})
	}
	return rows
}

// SandboxPairs formats one sandbox as labels and values.
func SandboxPairs(sandbox *sandboxesv1.Sandbox) [][2]string {
	pairs := [][2]string{
		{"ID", sandbox.GetId()},
		{"Name", orDash(sandbox.GetName())},
		{statusLabel, status(sandbox.GetStatus().String(), sandboxStatusPrefix)},
	}
	if message := sandbox.GetStatusMessage(); message != "" {
		pairs = append(pairs, [2]string{"Message", message})
	}
	return append(pairs, [][2]string{
		{"Image", sandbox.GetImage()},
		{"Digest", orDash(sandbox.GetImageDigest())},
		{"vCPUs", strconv.FormatUint(uint64(sandbox.GetResources().GetVcpus()), 10)},
		{"Memory", fmt.Sprintf("%d MiB", sandbox.GetResources().GetMemoryMib())},
		{"Disk", fmt.Sprintf("%d MiB", sandbox.GetDiskMib())},
		{"Network", orDash(word(sandbox.GetNetwork().String(), networkPrefix))},
		{"Idle stop", idleStop(sandbox.GetIdleTimeoutMs())},
		{"Host", orDash(sandbox.GetHost())},
		{"Created", stamp(sandbox.GetCreatedAt())},
		{"Started", stamp(sandbox.GetStartedAt())},
		{"Stopped", stamp(sandbox.GetStoppedAt())},
	}...)
}

// idleStop is a sandbox's idle timeout as a duration, or never.
func idleStop(ms int64) string {
	if ms <= 0 {
		return "never"
	}
	return "after " + (time.Duration(ms) * time.Millisecond).String()
}

// Sandboxes renders one page of sandboxes on server.
func (r Renderer) Sandboxes(sandboxes []*sandboxesv1.Sandbox, page *functionsv1.PaginationResponse, server, command string) error {
	if len(sandboxes) == 0 {
		_, err := fmt.Fprintln(r.w, "No sandboxes.")
		return err
	}
	p := style.New(r.w)
	if err := r.table(p.Title("Sandboxes on", server), SandboxColumns(), SandboxRows(sandboxes)); err != nil {
		return err
	}
	return pageFooter(r.w, p, len(sandboxes), page, command)
}

// Sandbox renders one sandbox.
func (r Renderer) Sandbox(sandbox *sandboxesv1.Sandbox) error {
	return Details(r.w, SandboxPairs(sandbox))
}
