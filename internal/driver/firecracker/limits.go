package firecracker

import (
	"errors"
	"fmt"
)

// Default per-microVM limits. Zero turns one off.
const (
	DefaultNetMiBPerSec   = 128
	DefaultDiskMiBPerSec  = 256
	DefaultDiskOpsPerSec  = 8000
	DefaultMaxConnections = 4096
)

const (
	bytesPerMiB = 1 << 20
	// refillMillis refills a token bucket once a second, so its size is its rate.
	refillMillis = 1000
)

// checkLimits rejects negative limits.
func checkLimits(cfg Config) error {
	var errs []error
	for name, v := range map[string]int{
		"net MiB/s": cfg.NetMiBPerSec, "disk MiB/s": cfg.DiskMiBPerSec,
		"disk ops/s": cfg.DiskOpsPerSec, "max connections": cfg.MaxConnections,
	} {
		if v < 0 {
			errs = append(errs, fmt.Errorf("%s must be 0 or more, got %d", name, v))
		}
	}
	return errors.Join(errs...)
}

// limiter is a Firecracker rate limiter, nil when both rates are zero.
func limiter(bytesPerSec, opsPerSec int) map[string]any {
	l := map[string]any{}
	if bytesPerSec > 0 {
		l["bandwidth"] = map[string]any{"size": bytesPerSec, "refill_time": refillMillis}
	}
	if opsPerSec > 0 {
		l["ops"] = map[string]any{"size": opsPerSec, "refill_time": refillMillis}
	}
	if len(l) == 0 {
		return nil
	}
	return l
}

func (d *Driver) diskLimiter() map[string]any {
	return limiter(d.cfg.DiskMiBPerSec*bytesPerMiB, d.cfg.DiskOpsPerSec)
}

func (d *Driver) netLimiter() map[string]any {
	return limiter(d.cfg.NetMiBPerSec*bytesPerMiB, 0)
}

// connRule caps the connections a namespace's guest has open, or is empty.
func connRule(maxConns int) string {
	if maxConns <= 0 {
		return ""
	}
	return fmt.Sprintf(`	chain forward {
		type filter hook forward priority 0; policy accept
		iifname "%s" ct state new ct count over %d drop
	}
`, tapName, maxConns)
}
