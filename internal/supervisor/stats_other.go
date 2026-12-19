//go:build !linux

package supervisor

import (
	"errors"

	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
)

// readStats needs the guest's /proc, which is Linux.
func readStats() (*supervisorv1.StatsResponse, error) {
	return nil, errors.ErrUnsupported
}

// watchBusy reads the guest's /proc, which is Linux.
func (s *Sandbox) watchBusy() {}
