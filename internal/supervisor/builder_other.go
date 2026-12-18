//go:build !linux

package supervisor

import "errors"

var errBuildLinux = errors.New("builds run in a Linux microVM")

func mountDrive(string, string) error { return errBuildLinux }

func unmountDrive(string) error { return errBuildLinux }
