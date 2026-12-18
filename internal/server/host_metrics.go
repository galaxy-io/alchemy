package server

import (
	"time"

	"github.com/jackc/pgx/v5/pgtype"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	"github.com/galaxy-io/alchemy/datastore/postgres/sqlcgen"
)

const (
	// hostMetricsInterval is how often every live host is sampled.
	hostMetricsInterval = 30 * time.Second
	// hostMetricsRetention is how long samples are kept.
	hostMetricsRetention = 7 * 24 * time.Hour
	// hostMetricsPruneEvery is how many rounds pass between prunes.
	hostMetricsPruneEvery = int(time.Hour / hostMetricsInterval)
)

// sampleHosts records what every live host reports until the service stops.
// Every server runs it, and each moment is stored once.
func (s *Service) sampleHosts() {
	ticker := time.NewTicker(hostMetricsInterval)
	defer ticker.Stop()
	for round := 0; ; round++ {
		select {
		case <-s.background.Done():
			return
		case now := <-ticker.C:
			at := now.Truncate(hostMetricsInterval)
			for _, host := range s.liveHosts() {
				if err := s.store.InsertHostMetrics(s.background, hostMetricsRow(host, at)); err != nil && s.background.Err() == nil {
					s.log.Debug("sample host", "host", host.GetHostname(), "err", err)
				}
			}
			if round%hostMetricsPruneEvery == 0 {
				before := pgtype.Timestamptz{Time: now.Add(-hostMetricsRetention), Valid: true}
				if err := s.store.DeleteHostMetricsBefore(s.background, before); err != nil {
					s.log.Warn("prune host metrics", "err", err)
				}
			}
		}
	}
}

// hostMetricsRow is one sample of host at the moment at.
func hostMetricsRow(host *functionsv1.Host, at time.Time) sqlcgen.InsertHostMetricsParams {
	sandboxes := min(host.GetSandboxes(), host.GetSlotsInUse())
	return sqlcgen.InsertHostMetricsParams{
		Host:             host.GetHostname(),
		SampledAt:        pgtype.Timestamptz{Time: at, Valid: true},
		StartedAt:        pgtype.Timestamptz{Time: time.UnixMilli(host.GetStartedAt()), Valid: true},
		Vcpus:            host.GetVcpus(),
		VcpusBusy:        host.GetVcpusCommitted() - host.GetVcpusIdle(),
		MemoryMib:        host.GetMemoryMib(),
		MemoryMibBusy:    host.GetMemoryMibCommitted() - host.GetMemoryMibIdle(),
		Slots:            host.GetSlots(),
		FunctionSlots:    host.GetSlotsInUse() - sandboxes,
		SandboxSlots:     sandboxes,
		RootfsCacheBytes: host.GetRootfsCacheBytes(),
		SandboxVcpus:     host.GetSandboxVcpus(),
		SandboxMemoryMib: host.GetSandboxMemoryMib(),
	}
}
