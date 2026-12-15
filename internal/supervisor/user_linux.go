package supervisor

import (
	"fmt"
	"os"
	"os/user"
	"strconv"
	"strings"
	"syscall"

	"golang.org/x/sys/unix"
)

// runAs resolves who runs the function, FunctionUser when spec is empty, and for anyone but root
// stops the function regaining privileges through setuid files. It returns
// nil outside a microVM, where the supervisor is not init.
func runAs(spec string) (*syscall.Credential, error) {
	if os.Getpid() != 1 {
		return nil, nil
	}
	uid, gid, err := lookupUser(spec)
	if err != nil {
		return nil, fmt.Errorf("user %q: %w", spec, err)
	}
	if uid == 0 {
		return nil, nil
	}
	// Every thread, since the fork may run on any of them; needs CGO_ENABLED=0.
	if _, _, errno := syscall.AllThreadsSyscall(syscall.SYS_PRCTL, unix.PR_SET_NO_NEW_PRIVS, 1, 0); errno != 0 {
		return nil, fmt.Errorf("no_new_privs: %w", errno)
	}
	return &syscall.Credential{Uid: uid, Gid: gid}, nil
}

// lookupUser reads user[:group] as Docker does: names come from the guest's
// /etc/passwd and /etc/group, and a uid without a group or an entry gets gid 0.
func lookupUser(spec string) (uid, gid uint32, err error) {
	if spec == "" {
		return FunctionUID, FunctionUID, nil
	}
	name, group, hasGroup := strings.Cut(spec, ":")
	var u *user.User
	if n, err := strconv.ParseUint(name, 10, 32); err == nil {
		uid = uint32(n)
		u, _ = user.LookupId(name)
	} else {
		if u, err = user.Lookup(name); err != nil {
			return 0, 0, err
		}
		uid, err = parseID(u.Uid)
		if err != nil {
			return 0, 0, err
		}
	}
	if u != nil && !hasGroup {
		gid, err = parseID(u.Gid)
		return uid, gid, err
	}
	if !hasGroup {
		return uid, 0, nil
	}
	if n, err := strconv.ParseUint(group, 10, 32); err == nil {
		return uid, uint32(n), nil
	}
	g, err := user.LookupGroup(group)
	if err != nil {
		return 0, 0, err
	}
	gid, err = parseID(g.Gid)
	return uid, gid, err
}

func parseID(s string) (uint32, error) {
	n, err := strconv.ParseUint(s, 10, 32)
	return uint32(n), err
}
