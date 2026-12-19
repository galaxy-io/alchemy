package server

import (
	"context"
	"errors"
	"net/http"
	"time"

	"connectrpc.com/connect"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
	"github.com/galaxy-io/alchemy/api/host/v1/hostv1connect"
	"github.com/galaxy-io/alchemy/datastore/postgres"
	"github.com/galaxy-io/alchemy/datastore/postgres/sqlcgen"
)

const (
	// sandboxMetricsInterval is how often every running sandbox is sampled.
	sandboxMetricsInterval = postgres.SandboxSampleInterval
	// sandboxMetricsTimeout is how long one sandbox may take to answer.
	sandboxMetricsTimeout = 5 * time.Second
	// sandboxMetricsRetention is how long samples are kept.
	sandboxMetricsRetention = 7 * 24 * time.Hour
	// sandboxMetricsPruneEvery is how many rounds pass between prunes.
	sandboxMetricsPruneEvery = int(time.Hour / sandboxMetricsInterval)
)

// sampleSandboxes records what every running sandbox uses until the service
// stops. Every server runs it, and each moment is stored once.
func (s *Service) sampleSandboxes() {
	ticker := time.NewTicker(sandboxMetricsInterval)
	defer ticker.Stop()
	streams := hostStreams()
	for round := 0; ; round++ {
		select {
		case <-s.background.Done():
			return
		case now := <-ticker.C:
			s.sampleRound(streams, now.Truncate(sandboxMetricsInterval))
			if round%sandboxMetricsPruneEvery == 0 {
				before := pgtype.Timestamptz{Time: now.Add(-sandboxMetricsRetention), Valid: true}
				if err := s.store.DeleteSandboxMetricsBefore(s.background, before); err != nil {
					s.log.Warn("prune sandbox metrics", "err", err)
				}
			}
		}
	}
}

// sampleRound stores one sample of every running sandbox at the moment at,
// then stops the ones idle past their timeout.
func (s *Service) sampleRound(streams *http.Client, at time.Time) {
	rows, err := s.store.ListPlacedSandboxes(s.background)
	if err != nil {
		s.log.Warn("list sandboxes to sample", "err", err)
		return
	}
	var idled []*sqlcgen.Sandbox
	for _, row := range rows {
		if row.Status != sqlcgen.SandboxStatusRunning {
			continue
		}
		addr := s.streamAddr(row.Host)
		if addr == "" {
			continue
		}
		idle, err := s.sampleSandbox(streams, addr, row, at)
		if err != nil && s.background.Err() == nil {
			s.log.Debug("sample sandbox", "sandbox", row.ID, "err", err)
		}
		if timeout := time.Duration(row.IdleTimeoutMs) * time.Millisecond; timeout > 0 && idle >= timeout {
			idled = append(idled, row)
		}
	}
	for _, row := range idled {
		s.stopIdle(row)
	}
}

// stopIdle stops row unless it was used since its sample. Every server
// tries, and the stop is recorded once.
func (s *Service) stopIdle(row *sqlcgen.Sandbox) {
	_, err := s.stopSandbox(s.background, row, time.Duration(row.IdleTimeoutMs)*time.Millisecond)
	if err != nil && !errors.Is(err, errSandboxBusy) && !errors.Is(err, pgx.ErrNoRows) {
		s.log.Warn("stop idle sandbox", "sandbox_id", row.ID, "host", row.Host, "err", err)
	}
}

// sampleSandbox stores one sample of row and returns how long it has been idle.
func (s *Service) sampleSandbox(streams *http.Client, addr string, row *sqlcgen.Sandbox, at time.Time) (time.Duration, error) {
	ctx, cancel := context.WithTimeout(s.background, sandboxMetricsTimeout)
	defer cancel()
	host := hostv1connect.NewHostServiceClient(streams, "http://"+addr)
	resp, err := host.Stats(ctx, connect.NewRequest(&hostv1.StatsRequest{SandboxId: row.ID}))
	if err != nil {
		return 0, err
	}
	stats := resp.Msg.GetStats()
	idle := time.Duration(stats.GetIdleMs()) * time.Millisecond
	return idle, s.store.InsertSandboxMetrics(ctx, sqlcgen.InsertSandboxMetricsParams{
		SandboxID:        row.ID,
		TenantID:         row.TenantID,
		SampledAt:        pgtype.Timestamptz{Time: at, Valid: true},
		CpuUsage:         stats.GetCpuUsage(),
		MemoryUsedBytes:  int64(stats.GetMemoryUsedBytes()),  //nolint:gosec // far below the limit
		MemoryTotalBytes: int64(stats.GetMemoryTotalBytes()), //nolint:gosec // far below the limit
		DiskUsedBytes:    int64(stats.GetDiskUsedBytes()),    //nolint:gosec // far below the limit
		DiskTotalBytes:   int64(stats.GetDiskTotalBytes()),   //nolint:gosec // far below the limit
		Host:             row.Host,
		Vcpus:            row.Vcpus,
		MemoryMib:        row.MemoryMib,
		DiskMib:          row.DiskMib,
	})
}
