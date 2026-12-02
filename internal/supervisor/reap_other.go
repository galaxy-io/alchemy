//go:build !linux

package supervisor

import "syscall"

// reap only matters as init in a microVM, which is Linux.
func (s *Sandbox) reap() {}

// endAll kills the given commands and their children.
func endAll(pids []int) {
	for _, pid := range pids {
		_ = syscall.Kill(-pid, syscall.SIGKILL)
	}
}
