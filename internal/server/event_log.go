package server

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"connectrpc.com/connect"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"google.golang.org/protobuf/proto"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	"github.com/galaxy-io/alchemy/datastore/postgres/sqlcgen"
)

const (
	// eventRetention is how long events are kept. Invocations have their own.
	eventRetention = 30 * 24 * time.Hour
	// eventPruneInterval is how often older events are deleted.
	eventPruneInterval = time.Hour
	mibPerGiB          = 1024
	// hostEventsQueue has one server store each event a host publishes.
	hostEventsQueue = "servers"
)

// ListEvents pages through stored events and invocations, newest first,
// without those of a kind the caller may not read.
func (s *Service) ListEvents(ctx context.Context, req *connect.Request[functionsv1.ListEventsRequest]) (*connect.Response[functionsv1.ListEventsResponse], error) {
	tenant, err := tenantFromContext(ctx)
	if err != nil {
		return nil, err
	}
	pg, err := pageFor(req.Msg.GetPagination())
	if err != nil {
		return nil, err
	}
	statuses := make([]string, 0, len(req.Msg.GetStatuses()))
	for _, want := range req.Msg.GetStatuses() {
		row, ok := invocationStatusRow(want)
		if !ok {
			return nil, connect.NewError(connect.CodeInvalidArgument, errors.New("statuses contains an invalid status"))
		}
		statuses = append(statuses, string(row))
	}
	readable, ok, err := s.readableEvents(ctx, req.Msg.GetKinds())
	if err != nil {
		return nil, err
	}
	if !ok {
		return connect.NewResponse(&functionsv1.ListEventsResponse{Pagination: pg.response(0, 0)}), nil
	}
	kinds := make([]int32, 0, len(readable))
	for _, kind := range readable {
		kinds = append(kinds, int32(kind))
	}
	invocation := int32(functionsv1.EventKind_EVENT_KIND_INVOCATION)
	count := sqlcgen.CountEventsParams{
		TenantID:       optionalText(tenant),
		Statuses:       statuses,
		Kinds:          kinds,
		Hosts:          append([]string{}, req.Msg.GetHosts()...),
		FunctionIds:    append([]string{}, req.Msg.GetFunctionIds()...),
		Since:          nullMillis(req.Msg.GetSinceMs()),
		Search:         strings.TrimSpace(req.Msg.GetSearch()),
		HasInvocations: len(kinds) == 0 || slices.Contains(kinds, invocation),
	}
	rows, err := s.store.ListEvents(ctx, sqlcgen.ListEventsParams{
		TenantID: count.TenantID, Statuses: count.Statuses, Kinds: count.Kinds, Hosts: count.Hosts,
		FunctionIds: count.FunctionIds, Since: count.Since, Search: count.Search, HasInvocations: count.HasInvocations,
		InvocationKind: invocation, RowLimit: pg.limit, RowOffset: pg.offset,
	})
	if err != nil {
		return nil, connect.NewError(connect.CodeInternal, err)
	}
	total, err := s.store.CountEvents(ctx, count)
	if err != nil {
		return nil, connect.NewError(connect.CodeInternal, err)
	}
	resp := &functionsv1.ListEventsResponse{Pagination: pg.response(len(rows), total)}
	for _, row := range rows {
		resp.Events = append(resp.Events, eventProto(row))
	}
	return connect.NewResponse(resp), nil
}

func eventProto(row *sqlcgen.ListEventsRow) *functionsv1.Event {
	ev := &functionsv1.Event{
		Id:         row.ID,
		Kind:       functionsv1.EventKind(row.Kind),
		CreatedAt:  row.CreatedAt.Time.UnixMilli(),
		Host:       row.Host,
		FunctionId: row.FunctionID,
		Version:    row.Version,
		SandboxId:  row.SandboxID,
		Workload:   row.Workload,
		StartKind:  startKindProto(sqlcgen.NullStartKind{StartKind: sqlcgen.StartKind(row.StartKind), Valid: row.StartKind != ""}),
		DurationUs: row.DurationUs,
		Detail:     row.Detail,
		TenantId:   row.TenantID,
	}
	if row.Status != "" {
		ev.Status = invocationStatusProto(sqlcgen.InvocationStatus(row.Status))
	}
	return ev
}

// onHostEvent stores what a host says happened on it.
func (s *Service) onHostEvent(_ context.Context, data []byte) proto.Message {
	ev := &functionsv1.Event{}
	if err := proto.Unmarshal(data, ev); err != nil {
		s.log.Warn("decode host event", "err", err)
		return nil
	}
	s.logEvent(ev)
	if ev.GetKind() == functionsv1.EventKind_EVENT_KIND_SANDBOX_BACKED_UP {
		err := s.store.SetSandboxBackedUp(s.background, sqlcgen.SetSandboxBackedUpParams{
			ID: ev.GetSandboxId(), TenantID: ev.GetTenantId(),
			BackedUpAt: pgtype.Timestamptz{Time: time.UnixMilli(ev.GetCreatedAt()), Valid: true},
		})
		if err != nil && s.background.Err() == nil {
			s.log.Warn("record sandbox backup", "sandbox_id", ev.GetSandboxId(), "err", err)
		}
		// A backup that lands after its sandbox was deleted goes with it.
		deleted, err := s.store.IsSandboxDeleted(s.background, sqlcgen.IsSandboxDeletedParams{TenantID: ev.GetTenantId(), ID: ev.GetSandboxId()})
		if errors.Is(err, pgx.ErrNoRows) || err == nil && deleted {
			s.removeBackups(ev.GetTenantId(), ev.GetSandboxId())
			return nil
		}
		// A host given up on while it still backed up leaves a sandbox that can start again.
		revived, err := s.store.ReviveLostSandbox(s.background, sqlcgen.ReviveLostSandboxParams{ID: ev.GetSandboxId(), TenantID: ev.GetTenantId()})
		if err == nil {
			s.logSandboxEvent(functionsv1.EventKind_EVENT_KIND_SANDBOX_STOPPED, revived, "Backed up as its host shut down, starts from that backup")
		}
	}
	return nil
}

// logEvent stores ev. An event that cannot be stored is only logged, so it
// never fails what it is about.
func (s *Service) logEvent(ev *functionsv1.Event) {
	at := time.Now()
	if ms := ev.GetCreatedAt(); ms > 0 {
		at = time.UnixMilli(ms)
	}
	err := s.store.InsertEvent(s.background, sqlcgen.InsertEventParams{
		TenantID:   optionalText(ev.GetTenantId()),
		Kind:       int32(ev.GetKind()),
		Host:       ev.GetHost(),
		FunctionID: optionalText(ev.GetFunctionId()),
		Version:    ev.GetVersion(),
		SandboxID:  optionalText(ev.GetSandboxId()),
		StartKind:  startKindRow(ev.GetStartKind()),
		DurationUs: ev.GetDurationUs(),
		Detail:     ev.GetDetail(),
		CreatedAt:  pgtype.Timestamptz{Time: at, Valid: true},
	})
	if err != nil && s.background.Err() == nil {
		s.log.Warn("store event", "kind", ev.GetKind(), "err", err)
	}
}

// pruneEvents deletes events past their retention until the service stops.
func (s *Service) pruneEvents() {
	ticker := time.NewTicker(eventPruneInterval)
	defer ticker.Stop()
	for {
		select {
		case <-s.background.Done():
			return
		case now := <-ticker.C:
			before := pgtype.Timestamptz{Time: now.Add(-eventRetention), Valid: true}
			if err := s.store.DeleteEventsBefore(s.background, before); err != nil && s.background.Err() == nil {
				s.log.Warn("prune events", "err", err)
			}
		}
	}
}

func (s *Service) logSandboxEvent(kind functionsv1.EventKind, row *sqlcgen.Sandbox, detail string) {
	s.logEvent(&functionsv1.Event{Kind: kind, TenantId: row.TenantID, SandboxId: row.ID, Host: row.Host, Detail: detail})
}

func (s *Service) logFunctionEvent(kind functionsv1.EventKind, tenant, functionID, detail string) {
	s.logEvent(&functionsv1.Event{Kind: kind, TenantId: tenant, FunctionId: functionID, Detail: detail})
}

// logVersionEvent stores how the build of row ended.
func (s *Service) logVersionEvent(row *sqlcgen.FunctionVersion, took time.Duration) {
	kind, detail := functionsv1.EventKind_EVENT_KIND_VERSION_READY, row.ImageDigest
	if row.Status != sqlcgen.FunctionVersionStatusReady {
		kind, detail = functionsv1.EventKind_EVENT_KIND_VERSION_FAILED, row.StatusMessage
	}
	s.logEvent(&functionsv1.Event{
		Kind: kind, TenantId: row.TenantID, FunctionId: row.FunctionID, Version: row.Version,
		DurationUs: took.Microseconds(), Detail: detail,
	})
}

// sandboxSize is what a sandbox holds, such as "1 vCPU, 64 MiB, 5 GiB disk".
func sandboxSize(row *sqlcgen.Sandbox) string {
	return fmt.Sprintf("%d vCPU, %d MiB, %.3g GiB disk", row.Vcpus, row.MemoryMib, float64(row.DiskMib)/mibPerGiB)
}

// functionChanges says what an update changed, such as "Timeout 30s → 1m".
func functionChanges(before, after *sqlcgen.Function) string {
	var changes []string
	add := func(label string, from, to any) {
		if from != to {
			changes = append(changes, fmt.Sprintf("%s %v → %v", label, from, to))
		}
	}
	add("Name", before.Name, after.Name)
	add("Timeout", durationLabel(before.TimeoutMs), durationLabel(after.TimeoutMs))
	add("Max concurrency", concurrencyLabel(before.MaxConcurrency), concurrencyLabel(after.MaxConcurrency))
	add("Retries", before.Retries, after.Retries)
	add("vCPU", before.Vcpus, after.Vcpus)
	add("Memory", fmt.Sprintf("%d MiB", before.MemoryMib), fmt.Sprintf("%d MiB", after.MemoryMib))
	if before.Network != after.Network {
		changes = append(changes, "Outbound access")
	}
	if before.Description != after.Description {
		changes = append(changes, "Description")
	}
	return strings.Join(changes, ", ")
}

// durationLabel is ms without its empty units, "10m" and not "10m0s".
func durationLabel(ms int64) string {
	label := (time.Duration(ms) * time.Millisecond).String()
	if strings.HasSuffix(label, "m0s") {
		label = strings.TrimSuffix(label, "0s")
	}
	if strings.HasSuffix(label, "h0m") {
		label = strings.TrimSuffix(label, "0m")
	}
	return label
}

func concurrencyLabel(limit int32) string {
	if limit == 0 {
		return "no limit"
	}
	return fmt.Sprint(limit)
}

// optionalText is v for a query, null when it is empty.
func optionalText(v string) pgtype.Text {
	return pgtype.Text{String: v, Valid: v != ""}
}
