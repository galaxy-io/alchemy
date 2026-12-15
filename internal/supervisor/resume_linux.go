package supervisor

import (
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"time"
	"unsafe"

	"golang.org/x/sys/unix"
)

// resume brings a guest that may have just been restored from a snapshot
// back in step with the host, as init only: the wall clock is set from the
// host's when the two disagree by more than a second, and the kernel's
// random generator is reseeded, since every instance restored from one
// snapshot wakes with the same generator state. A clock left off is
// tolerated; a generator left unseeded fails the call, since it would hand
// out the same bytes as its siblings.
func resume(hostTimeMs int64) error {
	if os.Getpid() != 1 {
		return nil
	}
	if hostTimeMs > 0 {
		host := time.UnixMilli(hostTimeMs)
		if drift := time.Until(host); drift > time.Second || drift < -time.Second {
			_ = unix.ClockSettime(unix.CLOCK_REALTIME, &unix.Timespec{Sec: host.Unix(), Nsec: int64(host.Nanosecond())})
		}
	}
	if err := reseed(); err != nil {
		return fmt.Errorf("reseed the random generator: %w", err)
	}
	return nil
}

// reseed credits fresh bytes from the virtio-rng device to the kernel's
// pool and makes the generator reseed from it at once. Writing to
// /dev/urandom would only mix the bytes in, and instances restored from one
// snapshot would hand out the same random bytes until the next scheduled
// reseed.
func reseed() error {
	seed := make([]byte, seedBytes)
	hwrng, err := os.Open("/dev/hwrng")
	if err != nil {
		return err
	}
	_, err = io.ReadFull(hwrng, seed)
	_ = hwrng.Close()
	if err != nil {
		return fmt.Errorf("read /dev/hwrng: %w", err)
	}
	random, err := os.OpenFile("/dev/urandom", os.O_WRONLY, 0)
	if err != nil {
		return err
	}
	defer func() { _ = random.Close() }()
	// struct rand_pool_info: entropy_count in bits, buf_size in bytes, buf.
	info := make([]byte, poolInfoHeader+seedBytes)
	binary.NativeEndian.PutUint32(info[0:], seedBytes*8)
	binary.NativeEndian.PutUint32(info[4:], seedBytes)
	copy(info[poolInfoHeader:], seed)
	fd := random.Fd()
	if _, _, errno := unix.Syscall(unix.SYS_IOCTL, fd, unix.RNDADDENTROPY, uintptr(unsafe.Pointer(&info[0]))); errno != 0 { //nolint:gosec // the ioctl reads info, which outlives the call
		return fmt.Errorf("add entropy: %w", errno)
	}
	if _, _, errno := unix.Syscall(unix.SYS_IOCTL, fd, unix.RNDRESEEDCRNG, 0); errno != 0 {
		return fmt.Errorf("reseed: %w", errno)
	}
	return nil
}

const (
	// seedBytes is how much of the virtio-rng device each reseed takes.
	seedBytes = 64
	// poolInfoHeader is rand_pool_info's two 32-bit counts before the bytes.
	poolInfoHeader = 8
)

// scratch are the guest's tmpfs mounts, emptied after every invocation.
var scratch = []string{"/tmp", "/run"}

// sweep kills every process in the guest but init, reaps them and empties
// scratch, as init only: orphans are init's children, and init must reap them or they stay
// zombies. Invocations run one at a time, so nothing else is waiting on a
// child.
func sweep() {
	if os.Getpid() != 1 {
		return
	}
	_ = unix.Kill(-1, unix.SIGKILL)
	for {
		_, err := unix.Wait4(-1, nil, 0, nil)
		if errors.Is(err, unix.EINTR) {
			continue
		}
		if err != nil {
			break
		}
	}
	// Nothing one invocation writes there reaches the next on a warm instance.
	for _, dir := range scratch {
		entries, _ := os.ReadDir(dir)
		for _, e := range entries {
			_ = os.RemoveAll(filepath.Join(dir, e.Name()))
		}
	}
}
