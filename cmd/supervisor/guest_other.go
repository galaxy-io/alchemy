//go:build !linux

package main

import (
	"errors"
	"net"
)

func initGuest() error { return errors.New("init mode is Linux-only") }

func mountRoot(string) error { return errors.New("init mode is Linux-only") }

func initBuild() error { return errors.New("init mode is Linux-only") }

const buildInput, buildOutput, buildDir = "", "", ""

func freezeDisk() error { return nil }

func listenVsock(uint32) (net.Listener, error) {
	return nil, errors.New("vsock is Linux-only")
}
