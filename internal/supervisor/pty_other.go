//go:build !linux

package supervisor

import (
	"errors"
	"os"
)

// openPTY needs the guest's devpts, which is Linux.
func openPTY() (master, slave *os.File, err error) {
	return nil, nil, errors.ErrUnsupported
}

func resizePTY(*os.File, uint16, uint16) error { return errors.ErrUnsupported }
