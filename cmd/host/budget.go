package main

import (
	"bufio"
	"bytes"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"path"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"

	"github.com/galaxy-io/alchemy/internal/host"
)

const (
	cgroupRoot  = "/sys/fs/cgroup"
	procCgroup  = "/proc/self/cgroup"
	procMeminfo = "/proc/meminfo"
	bytesPerMiB = 1 << 20
	kibPerMiB   = 1 << 10
	// The reserve kept for the host process, Firecracker and the page cache:
	// memoryReservePercent of the memory, and at least memoryReserveMinMiB.
	memoryReservePercent = 10
	memoryReserveMinMiB  = 512
	// vcpuOvercommit is how many guest vCPUs each core backs.
	vcpuOvercommit = 4
)

// fillBudget sets an unset budget to what the machine allows.
func fillBudget(cfg *host.Config, log *slog.Logger) {
	if cfg.MemoryMiB != 0 && cfg.VCPUs != 0 {
		return
	}
	memory, vcpus, err := detectBudget()
	if err != nil {
		log.Warn("no resource budget detected, set MEMORY_BUDGET_MIB and VCPU_BUDGET", "err", err)
	}
	if cfg.MemoryMiB == 0 {
		cfg.MemoryMiB = memory
	}
	if cfg.VCPUs == 0 {
		cfg.VCPUs = vcpus
	}
}

// detectBudget is the guest memory and vCPUs a host may commit: what its
// cgroup allows, or the machine when the cgroup sets no limit, less a
// reserve for the host itself. Call it before the driver moves the host
// into a child cgroup of its own, which has no limit.
func detectBudget() (memoryMiB, vcpus int64, err error) {
	memory, err := memTotalMiB()
	if err != nil {
		return 0, 0, err
	}
	if limit, ok := cgroupMemoryMiB(); ok {
		memory = min(memory, limit)
	}
	reserve := max(memoryReserveMinMiB, memory*memoryReservePercent/100)
	if memory <= reserve {
		return 0, 0, fmt.Errorf("%d MiB of memory leaves nothing past the %d MiB reserve", memory, reserve)
	}
	// GOMAXPROCS defaults to the cgroup's CPU limit, or the cores when it has none.
	cores := int64(runtime.GOMAXPROCS(0))
	return memory - reserve, cores * vcpuOvercommit, nil
}

// memTotalMiB is the machine's memory.
func memTotalMiB() (int64, error) {
	raw, err := os.ReadFile(procMeminfo)
	if err != nil {
		return 0, err
	}
	sc := bufio.NewScanner(bytes.NewReader(raw))
	for sc.Scan() {
		if rest, ok := strings.CutPrefix(sc.Text(), "MemTotal:"); ok {
			kib, err := strconv.ParseInt(strings.TrimSuffix(strings.TrimSpace(rest), " kB"), 10, 64)
			if err != nil {
				return 0, fmt.Errorf("MemTotal: %w", err)
			}
			return kib / kibPerMiB, nil
		}
	}
	return 0, errors.New("no MemTotal in " + procMeminfo)
}

// cgroupMemoryMiB is the tightest memory.max of the host's cgroup and the
// ancestors it can see, if any sets one.
func cgroupMemoryMiB() (int64, bool) {
	raw, err := os.ReadFile(procCgroup)
	if err != nil {
		return 0, false
	}
	var rel string
	sc := bufio.NewScanner(bytes.NewReader(raw))
	for sc.Scan() {
		if r, ok := strings.CutPrefix(sc.Text(), "0::"); ok {
			rel = r
		}
	}
	if rel == "" {
		return 0, false
	}
	var limit int64
	found := false
	for dir := path.Clean(rel); ; dir = path.Dir(dir) {
		// "max" and a missing file set no limit.
		if b, err := os.ReadFile(filepath.Join(cgroupRoot, dir, "memory.max")); err == nil { //nolint:gosec // dir is from /proc/self/cgroup
			if v, err := strconv.ParseInt(strings.TrimSpace(string(b)), 10, 64); err == nil && (!found || v/bytesPerMiB < limit) {
				limit, found = v/bytesPerMiB, true
			}
		}
		if dir == "/" || dir == "." {
			return limit, found
		}
	}
}
