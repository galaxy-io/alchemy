package supervisor

import (
	"os"
	"os/signal"
	"strconv"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

const (
	procDir = "/proc"
	// initPID adopts every orphan in the guest.
	initPID = 1
	// kthreaddPID is the parent of every kernel thread.
	kthreaddPID = 2
	// zombieState is the state of a process that exited and was not waited on.
	zombieState = "Z"
	// commandEnd closes the command name in a stat line.
	commandEnd = ") "
	// stopGrace is how long processes get to exit after SIGTERM.
	stopGrace = 5 * time.Second
	// killGrace is how long the kernel gets to tear down what SIGKILL hit.
	killGrace = time.Second
	// stopPoll is how often Stop looks for processes that are still there.
	stopPoll = 50 * time.Millisecond
)

// process is one line of the guest's process table.
type process struct {
	pid, parent int
	zombie      bool
}

// processes reads the guest's process table, without kernel threads.
func processes() []process {
	entries, err := os.ReadDir(procDir)
	if err != nil {
		return nil
	}
	var out []process
	for _, e := range entries {
		if !isNumber(e.Name()) {
			continue
		}
		stat, err := os.ReadFile(procDir + "/" + e.Name() + "/stat")
		if err != nil {
			continue
		}
		// State and parent follow the command, which may itself hold spaces.
		end := strings.LastIndex(string(stat), commandEnd)
		if end < 0 {
			continue
		}
		fields := strings.Fields(string(stat)[end+len(commandEnd):])
		if len(fields) < 2 {
			continue
		}
		pid, _ := strconv.Atoi(e.Name())
		parent, _ := strconv.Atoi(fields[1])
		if pid == kthreaddPID || parent == kthreaddPID || parent == 0 {
			continue
		}
		out = append(out, process{pid: pid, parent: parent, zombie: fields[0] == zombieState})
	}
	return out
}

// isNumber reports whether name is a pid directory of /proc.
func isNumber(name string) bool {
	return name != "" && strings.Trim(name, "0123456789") == ""
}

// reap waits on the orphans init adopts, as init only. Commands Exec waits
// on are left to it.
func (s *Sandbox) reap() {
	if os.Getpid() != initPID {
		return
	}
	exited := make(chan os.Signal, 1)
	signal.Notify(exited, unix.SIGCHLD)
	for {
		select {
		case <-exited:
		case <-s.orphans:
		}
		s.mu.Lock()
		for _, p := range processes() {
			if p.zombie && p.parent == initPID && !s.running[p.pid] {
				_, _ = unix.Wait4(p.pid, nil, unix.WNOHANG, nil)
			}
		}
		s.mu.Unlock()
	}
}

// endAll asks every process in the guest to exit, then kills what is left.
// Outside a microVM it kills the given commands and their children.
func endAll(pids []int) {
	if os.Getpid() != initPID {
		for _, pid := range pids {
			_ = unix.Kill(-pid, unix.SIGKILL)
		}
		return
	}
	_ = unix.Kill(-1, unix.SIGTERM)
	if !waitGone(stopGrace) {
		_ = unix.Kill(-1, unix.SIGKILL)
		waitGone(killGrace)
	}
	unix.Sync()
}

// waitGone reports whether only init is left running within the grace.
func waitGone(grace time.Duration) bool {
	deadline := time.Now().Add(grace)
	for {
		alive := 0
		for _, p := range processes() {
			if p.pid != initPID && !p.zombie {
				alive++
			}
		}
		if alive == 0 {
			return true
		}
		if time.Now().After(deadline) {
			return false
		}
		time.Sleep(stopPoll)
	}
}
