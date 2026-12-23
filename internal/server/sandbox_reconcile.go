package server

import (
	"context"
	"time"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
	"github.com/galaxy-io/alchemy/datastore/postgres/sqlcgen"
	"github.com/galaxy-io/alchemy/internal/bus"
)

const (
	// sandboxReconcileInterval is how often stored sandboxes are checked
	// against what hosts say.
	sandboxReconcileInterval = 10 * time.Second
	// sandboxUnlistedGrace is how long a running sandbox may be missing
	// from its host's heartbeat, which trails a start.
	sandboxUnlistedGrace = 30 * time.Second
	// backupSweepInterval is how often the backups of deleted sandboxes
	// are deleted again, and backupSweepWindow for how long after the
	// delete: past the grace a host gets to shut down, so past any upload.
	backupSweepInterval = 10 * time.Minute
	backupSweepWindow   = 3 * backupSweepInterval
)

// reconcileSandboxes keeps stored sandboxes true to their hosts until the
// service stops: a sandbox whose host stays gone is lost, one a restarted
// host no longer runs is stopped, and a start no server finished has
// failed. Every server runs it, and each change applies once.
func (s *Service) reconcileSandboxes() {
	ticker := time.NewTicker(sandboxReconcileInterval)
	defer ticker.Stop()
	sweep := time.NewTicker(backupSweepInterval)
	defer sweep.Stop()
	// gone is when each host was first seen missing.
	gone := make(map[string]time.Time)
	for {
		select {
		case <-s.background.Done():
			return
		case <-sweep.C:
			s.sweepDeletedBackups(s.background)
			continue
		case <-ticker.C:
		}
		// Off the bus every host looks gone, so nothing is decided and the grace starts over.
		if !s.onBus() {
			clear(gone)
			continue
		}
		rows, err := s.store.ListPlacedSandboxes(s.background)
		if err != nil {
			s.log.Warn("list sandboxes to reconcile", "err", err)
			continue
		}
		now := time.Now()
		missing := make(map[string]bool)
		for _, row := range rows {
			s.reconcileSandbox(s.background, row, now, gone, missing)
		}
		for host := range gone {
			if !missing[host] {
				delete(gone, host)
			}
		}
	}
}

// onBus reports whether this server reaches the bus, and so hears the hosts that are up.
func (s *Service) onBus() bool {
	ctx, cancel := context.WithTimeout(s.background, sandboxReconcileInterval)
	defer cancel()
	return s.bus.Flush(ctx) == nil
}

// reconcileSandbox applies what row's host says to row. It notes a host
// that is not up in missing, and in gone when it is new there.
func (s *Service) reconcileSandbox(ctx context.Context, row *sqlcgen.Sandbox, now time.Time, gone map[string]time.Time, missing map[string]bool) {
	if row.Status == sqlcgen.SandboxStatusStarting {
		if limit := s.cfg.BuildTimeout + s.cfg.HostWait + 4*sandboxStartMargin; now.Sub(row.UpdatedAt.Time) > limit {
			failed, err := s.store.SetSandboxFailed(ctx, sqlcgen.SetSandboxFailedParams{ID: row.ID, StatusMessage: "the server starting the sandbox went away"})
			if err != nil {
				s.log.Warn("fail abandoned sandbox start", "sandbox_id", row.ID, "err", err)
				return
			}
			s.logSandboxEvent(functionsv1.EventKind_EVENT_KIND_SANDBOX_FAILED, failed, failed.StatusMessage)
			s.stopAbandoned(ctx, failed)
		}
		return
	}
	if row.Host == "" {
		return
	}
	// Its last backup is still on the way, so nothing is decided from an older one.
	if s.hostDraining(row.Host) {
		return
	}
	up, runs := s.hostRuns(row.Host, row.ID)
	if !up {
		missing[row.Host] = true
		since, ok := gone[row.Host]
		if !ok {
			gone[row.Host] = now
			return
		}
		if now.Sub(since) > bus.SandboxHostGrace {
			if s.unplace(ctx, row) {
				return
			}
			why := "host " + row.Host + " is gone, and the disk with it"
			n, err := s.store.SetSandboxLost(ctx, sqlcgen.SetSandboxLostParams{ID: row.ID, StatusMessage: why, Was: row.Status, Host: row.Host})
			if n > 0 {
				s.logSandboxEvent(functionsv1.EventKind_EVENT_KIND_SANDBOX_LOST, row, why)
			}
			if err != nil {
				s.log.Warn("mark sandbox lost", "sandbox_id", row.ID, "err", err)
			}
		}
		return
	}
	if row.Status == sqlcgen.SandboxStatusRunning && !runs && now.Sub(row.UpdatedAt.Time) > sandboxUnlistedGrace {
		stopped, err := s.store.SetSandboxStopped(ctx, sqlcgen.SetSandboxStoppedParams{ID: row.ID, StartedAt: row.StartedAt})
		if err != nil {
			s.log.Warn("mark sandbox stopped", "sandbox_id", row.ID, "err", err)
			return
		}
		s.logSandboxEvent(functionsv1.EventKind_EVENT_KIND_SANDBOX_STOPPED, stopped, "No longer running on its host")
	}
}

// stopAbandoned stops what the host may have booted for a start no server
// finished. The disk stays for the next start.
func (s *Service) stopAbandoned(ctx context.Context, row *sqlcgen.Sandbox) {
	if row.Host == "" {
		return
	}
	ctx, cancel := context.WithTimeout(ctx, sandboxStopTimeout)
	defer cancel()
	resp := &hostv1.StopSandboxResponse{}
	err := s.hostRequest(ctx, bus.HostSandboxStopSubject(row.Host), row.Host, &hostv1.StopSandboxRequest{Id: row.ID}, resp)
	if err == nil {
		err = hostError(resp.GetError())
	}
	if err != nil {
		s.log.Warn("stop abandoned sandbox", "sandbox_id", row.ID, "host", row.Host, "err", err)
	}
}

// hostRuns reports whether host is up and whether it runs sandbox id.
// hostDraining is whether host said it is shutting down within the last HostTTL.
func (s *Service) hostDraining(host string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	said, ok := s.draining[host]
	if ok && time.Since(said) > s.cfg.HostTTL {
		delete(s.draining, host)
		return false
	}
	return ok
}

func (s *Service) hostRuns(host, id string) (up, runs bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	k := s.hosts[host]
	if k == nil || time.Since(k.seen) > s.cfg.HostTTL {
		return false, false
	}
	return true, k.sandboxes[id]
}
