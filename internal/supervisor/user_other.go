//go:build !linux

package supervisor

import "syscall"

// runAs only matters inside a microVM, which is Linux.
func runAs(string) (*syscall.Credential, error) { return nil, nil }
