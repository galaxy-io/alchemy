package supervisor

import (
	"bufio"
	"bytes"
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
	"sync"

	"golang.org/x/sys/unix"

	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
)

const (
	bytesPerKiB = 1 << 10
	statIdle    = 3
	statIOWait  = 4
	// statCPUFields leaves out guest time, which user time already counts.
	statCPUFields = 8
)

// cpuLast is the reading the next cpu usage is measured from.
var cpuLast struct {
	sync.Mutex
	busy, total uint64
}

// readStats reads what the guest uses from /proc and the root filesystem.
func readStats() (*supervisorv1.StatsResponse, error) {
	usage, err := cpuUsage()
	if err != nil {
		return nil, err
	}
	total, available, err := memoryBytes()
	if err != nil {
		return nil, err
	}
	var fs unix.Statfs_t
	if err := unix.Statfs("/", &fs); err != nil {
		return nil, fmt.Errorf("statfs /: %w", err)
	}
	block := uint64(max(fs.Bsize, 0)) //nolint:gosec // clamped
	return &supervisorv1.StatsResponse{
		CpuUsage:         usage,
		MemoryUsedBytes:  total - min(available, total),
		MemoryTotalBytes: total,
		DiskUsedBytes:    (fs.Blocks - fs.Bfree) * block,
		DiskTotalBytes:   fs.Blocks * block,
	}, nil
}

// cpuUsage is the share of every CPU that was busy since the last call, or
// since boot on the first.
func cpuUsage() (float64, error) {
	data, err := os.ReadFile("/proc/stat")
	if err != nil {
		return 0, err
	}
	line, _, _ := bytes.Cut(data, []byte("\n"))
	fields := strings.Fields(string(line))
	if len(fields) < statCPUFields+1 || fields[0] != "cpu" {
		return 0, errors.New("/proc/stat has no cpu line")
	}
	var busy, total uint64
	for i, f := range fields[1 : statCPUFields+1] {
		n, err := strconv.ParseUint(f, 10, 64)
		if err != nil {
			return 0, fmt.Errorf("/proc/stat: %w", err)
		}
		total += n
		if i != statIdle && i != statIOWait {
			busy += n
		}
	}
	cpuLast.Lock()
	defer cpuLast.Unlock()
	elapsed, used := total-cpuLast.total, busy-cpuLast.busy
	cpuLast.busy, cpuLast.total = busy, total
	if elapsed == 0 || used > elapsed {
		return 0, nil
	}
	return float64(used) / float64(elapsed), nil
}

// memoryBytes is the guest's memory and how much of it a new process could take.
func memoryBytes() (total, available uint64, err error) {
	f, err := os.Open("/proc/meminfo")
	if err != nil {
		return 0, 0, err
	}
	defer func() { _ = f.Close() }()
	scan := bufio.NewScanner(f)
	for scan.Scan() {
		key, rest, ok := strings.Cut(scan.Text(), ":")
		if !ok || (key != "MemTotal" && key != "MemAvailable") {
			continue
		}
		n, err := strconv.ParseUint(strings.TrimSuffix(strings.TrimSpace(rest), " kB"), 10, 64)
		if err != nil {
			return 0, 0, fmt.Errorf("/proc/meminfo %s: %w", key, err)
		}
		if key == "MemTotal" {
			total = n * bytesPerKiB
		} else {
			available = n * bytesPerKiB
		}
	}
	if total == 0 {
		return 0, 0, errors.New("/proc/meminfo has no MemTotal")
	}
	return total, available, scan.Err()
}
