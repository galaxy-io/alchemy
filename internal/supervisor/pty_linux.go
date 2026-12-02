package supervisor

import (
	"os"
	"strconv"

	"golang.org/x/sys/unix"
)

const (
	// ptmxPath opens a new terminal on the devpts the guest mounts.
	ptmxPath = "/dev/ptmx"
	// ptsDir holds the process side of every terminal.
	ptsDir = "/dev/pts/"
)

// openPTY makes a terminal: master is the host's side of it, and slave is
// what the process reads and writes.
func openPTY() (master, slave *os.File, err error) {
	master, err = os.OpenFile(ptmxPath, os.O_RDWR|unix.O_NOCTTY, 0)
	if err != nil {
		return nil, nil, err
	}
	var number int
	var ioctlErr error
	// Control keeps the file with the poller, so Close ends a blocked Read.
	if err := control(master, func(fd int) {
		if ioctlErr = unix.IoctlSetPointerInt(fd, unix.TIOCSPTLCK, 0); ioctlErr != nil {
			return
		}
		number, ioctlErr = unix.IoctlGetInt(fd, unix.TIOCGPTN)
	}); err != nil {
		ioctlErr = err
	}
	if ioctlErr != nil {
		_ = master.Close()
		return nil, nil, ioctlErr
	}
	slave, err = os.OpenFile(ptsDir+strconv.Itoa(number), os.O_RDWR|unix.O_NOCTTY, 0)
	if err != nil {
		_ = master.Close()
		return nil, nil, err
	}
	return master, slave, nil
}

// resizePTY sets the terminal's window size, which the process is told of.
func resizePTY(master *os.File, rows, cols uint16) error {
	var ioctlErr error
	if err := control(master, func(fd int) {
		ioctlErr = unix.IoctlSetWinsize(fd, unix.TIOCSWINSZ, &unix.Winsize{Row: rows, Col: cols})
	}); err != nil {
		return err
	}
	return ioctlErr
}

// control runs do on f's descriptor without taking it from the poller.
func control(f *os.File, do func(fd int)) error {
	conn, err := f.SyscallConn()
	if err != nil {
		return err
	}
	return conn.Control(func(fd uintptr) { do(int(fd)) }) //nolint:gosec // a file descriptor fits an int
}
