package server

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"net/http"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"

	"connectrpc.com/connect"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"google.golang.org/protobuf/proto"

	"github.com/galaxy-io/latchkey"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
	"github.com/galaxy-io/alchemy/api/host/v1/hostv1connect"
	sandboxesv1 "github.com/galaxy-io/alchemy/api/sandboxes/v1"
	"github.com/galaxy-io/alchemy/api/sandboxes/v1/sandboxesv1connect"
	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
	"github.com/galaxy-io/alchemy/datastore/postgres/sqlcgen"
	"github.com/galaxy-io/alchemy/internal/backup"
	"github.com/galaxy-io/alchemy/internal/bus"
)

const (
	// defaultSandboxRuntime is the image of a sandbox that names none,
	// under RuntimeImagePrefix.
	defaultSandboxRuntime   = "sandbox:24.04"
	defaultSandboxVCPUs     = 1
	defaultSandboxMemoryMiB = 512
	defaultSandboxDiskMiB   = 2 << 10
	minSandboxDiskMiB       = 64
	// minSandboxIdleTimeout leaves room for two samples of a sandbox.
	minSandboxIdleTimeout = 2 * sandboxMetricsInterval
	// maxSandboxIdleTimeoutMs is the longest timeout a time.Duration holds.
	maxSandboxIdleTimeoutMs = math.MaxInt64 / int64(time.Millisecond)
	// sandboxStartMargin is how long past the host's own limit a server
	// waits for a start's reply.
	sandboxStartMargin = 15 * time.Second
	// sandboxStopTimeout covers the guest's shutdown and the host's wait.
	sandboxStopTimeout = 45 * time.Second
	// sandboxIDPrefix is how many characters of its id name an unnamed
	// sandbox's guest.
	sandboxIDPrefix = 8
)

// hostLabel is a name that can be a guest's hostname as it is.
// hostRefusals are the replies of a host that another host may not give.
var hostRefusals = []string{"unavailable", "failed_precondition", hostNoDisk}

// hostNoDisk is the reply of a host whose disk budget has no room for a sandbox's disk.
const hostNoDisk = "resource_exhausted"

var hostLabel = regexp.MustCompile(`^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$`)

// SandboxesService implements sandboxes.v1: sandboxes are rows in the
// store, placed on a host that holds the disk and runs the microVM.
type SandboxesService struct {
	sandboxesv1connect.UnimplementedSandboxesServiceHandler

	svc *Service
	// streams dials hosts' own ports, for what does not fit the bus.
	streams *http.Client

	// routes remembers where each sandbox runs for a moment, so typing into
	// a terminal does not read the store for every key.
	routesMu sync.Mutex
	routes   map[shellRouteKey]shellRoute

	// recheck is how often an open terminal's access is checked again.
	recheck time.Duration
}

// NewSandboxesService returns the sandboxes handler, scoped to each
// request's tenant.
func (s *Service) NewSandboxesService() *SandboxesService {
	// Hosts serve unencrypted HTTP/2, which carries many commands on one
	// connection.
	return &SandboxesService{
		svc:     s,
		streams: hostStreams(),
		routes:  make(map[shellRouteKey]shellRoute),
		recheck: latchkey.DefaultRecheckInterval,
	}
}

// hostStreams is a client of hosts' own ports.
func hostStreams() *http.Client {
	protocols := new(http.Protocols)
	protocols.SetUnencryptedHTTP2(true)
	return &http.Client{Transport: &http.Transport{Protocols: protocols}}
}

// CreateSandbox makes a sandbox and returns it while it starts on the least
// loaded host with room. One that does not start is kept as failed.
func (a *SandboxesService) CreateSandbox(ctx context.Context, req *connect.Request[sandboxesv1.CreateSandboxRequest]) (*connect.Response[sandboxesv1.CreateSandboxResponse], error) {
	tenant, err := tenantFromContext(ctx)
	if err != nil {
		return nil, err
	}
	params, err := a.svc.sandboxParams(tenant, req.Msg)
	if err != nil {
		return nil, err
	}
	row, err := a.svc.store.CreateSandbox(ctx, params)
	if err != nil {
		return nil, storeError(err, "a sandbox named %q already exists", params.Name)
	}
	a.svc.tasks.Go(func() {
		if _, err := a.svc.startSandbox(ctx, row); err != nil {
			a.svc.log.Info("sandbox did not start", "sandbox_id", row.ID, "err", err)
		}
	})
	return connect.NewResponse(&sandboxesv1.CreateSandboxResponse{Sandbox: sandboxProto(row)}), nil
}

// GetSandbox returns one sandbox.
func (a *SandboxesService) GetSandbox(ctx context.Context, req *connect.Request[sandboxesv1.GetSandboxRequest]) (*connect.Response[sandboxesv1.GetSandboxResponse], error) {
	row, err := a.sandbox(ctx, req.Msg.GetId())
	if err != nil {
		return nil, err
	}
	return connect.NewResponse(&sandboxesv1.GetSandboxResponse{Sandbox: sandboxProto(row)}), nil
}

// ListSandboxes returns the tenant's sandboxes, oldest first.
func (a *SandboxesService) ListSandboxes(ctx context.Context, req *connect.Request[sandboxesv1.ListSandboxesRequest]) (*connect.Response[sandboxesv1.ListSandboxesResponse], error) {
	tenant, err := tenantFromContext(ctx)
	if err != nil {
		return nil, err
	}
	p, err := pageFor(req.Msg.GetPagination())
	if err != nil {
		return nil, err
	}
	search := strings.TrimSpace(req.Msg.GetSearch())
	host := strings.TrimSpace(req.Msg.GetHost())
	rows, err := a.svc.store.ListSandboxes(ctx, sqlcgen.ListSandboxesParams{TenantID: tenant, Search: search, Host: host, RowLimit: p.limit, RowOffset: p.offset})
	if err != nil {
		return nil, connect.NewError(connect.CodeInternal, err)
	}
	total, err := a.svc.store.CountSandboxes(ctx, sqlcgen.CountSandboxesParams{TenantID: tenant, Search: search, Host: host})
	if err != nil {
		return nil, connect.NewError(connect.CodeInternal, err)
	}
	resp := &sandboxesv1.ListSandboxesResponse{Pagination: p.response(len(rows), total)}
	for _, row := range rows {
		resp.Sandboxes = append(resp.Sandboxes, sandboxProto(row))
	}
	return connect.NewResponse(resp), nil
}

// StartSandbox boots a stopped or failed sandbox on the host that holds
// its disk.
func (a *SandboxesService) StartSandbox(ctx context.Context, req *connect.Request[sandboxesv1.StartSandboxRequest]) (*connect.Response[sandboxesv1.StartSandboxResponse], error) {
	tenant, err := tenantFromContext(ctx)
	if err != nil {
		return nil, err
	}
	row, err := a.svc.store.ClaimSandboxStart(ctx, sqlcgen.ClaimSandboxStartParams{TenantID: tenant, ID: req.Msg.GetId()})
	if errors.Is(err, pgx.ErrNoRows) {
		current, err := a.sandbox(ctx, req.Msg.GetId())
		if err != nil {
			return nil, err
		}
		return nil, connect.NewError(connect.CodeFailedPrecondition, fmt.Errorf("sandbox is %s", current.Status))
	}
	if err != nil {
		return nil, connect.NewError(connect.CodeInternal, err)
	}
	started, err := a.svc.startSandbox(ctx, row)
	if err != nil {
		return nil, err
	}
	return connect.NewResponse(&sandboxesv1.StartSandboxResponse{Sandbox: sandboxProto(started)}), nil
}

// StopSandbox has the sandbox's host stop it. Its disk stays on that host.
func (a *SandboxesService) StopSandbox(ctx context.Context, req *connect.Request[sandboxesv1.StopSandboxRequest]) (*connect.Response[sandboxesv1.StopSandboxResponse], error) {
	row, err := a.sandbox(ctx, req.Msg.GetId())
	if err != nil {
		return nil, err
	}
	switch row.Status {
	case sqlcgen.SandboxStatusStopped:
		return connect.NewResponse(&sandboxesv1.StopSandboxResponse{Sandbox: sandboxProto(row)}), nil
	case sqlcgen.SandboxStatusRunning:
	default:
		return nil, connect.NewError(connect.CodeFailedPrecondition, fmt.Errorf("sandbox is %s", row.Status))
	}
	stopped, err := a.svc.stopSandbox(ctx, row, 0)
	if errors.Is(err, pgx.ErrNoRows) {
		stopped, err = a.sandbox(ctx, row.ID)
	}
	if err != nil {
		return nil, err
	}
	return connect.NewResponse(&sandboxesv1.StopSandboxResponse{Sandbox: sandboxProto(stopped)}), nil
}

// errSandboxBusy is a stop that found the sandbox in use.
var errSandboxBusy = errors.New("the sandbox is in use")

// stopSandbox has row's host stop it and records that. It returns
// pgx.ErrNoRows when the sandbox no longer ran. The stop goes on when the
// caller goes away, as the guest's does. With ifIdle set it stops only a
// sandbox idle that long, and returns errSandboxBusy for any other.
func (s *Service) stopSandbox(ctx context.Context, row *sqlcgen.Sandbox, ifIdle time.Duration) (*sqlcgen.Sandbox, error) {
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), sandboxStopTimeout)
	defer cancel()
	resp := &hostv1.StopSandboxResponse{}
	req := &hostv1.StopSandboxRequest{Id: row.ID, IfIdleMs: ifIdle.Milliseconds()}
	if err := s.hostRequest(ctx, bus.HostSandboxStopSubject(row.Host), row.Host, req, resp); err != nil {
		return nil, err
	}
	if err := hostError(resp.GetError()); err != nil {
		return nil, err
	}
	if resp.GetBusy() {
		return nil, errSandboxBusy
	}
	stopped, err := s.store.SetSandboxStopped(ctx, sqlcgen.SetSandboxStoppedParams{ID: row.ID, StartedAt: row.StartedAt})
	if err == nil {
		detail := "Stopped manually, disk kept"
		if ifIdle > 0 {
			detail = "Stopped after " + ifIdle.String() + " idle, disk kept"
		}
		s.logSandboxEvent(functionsv1.EventKind_EVENT_KIND_SANDBOX_STOPPED, stopped, detail)
	}
	return stopped, err
}

// DeleteSandbox stops the sandbox, deletes its disk and forgets it. The
// disk of a sandbox whose host is not up goes with that host.
func (a *SandboxesService) DeleteSandbox(ctx context.Context, req *connect.Request[sandboxesv1.DeleteSandboxRequest]) (*connect.Response[sandboxesv1.DeleteSandboxResponse], error) {
	row, err := a.sandbox(ctx, req.Msg.GetId())
	if err != nil {
		return nil, err
	}
	if err := a.svc.removeSandbox(ctx, row); err != nil {
		return nil, err
	}
	host, err := a.svc.store.DeleteSandbox(ctx, sqlcgen.DeleteSandboxParams{TenantID: row.TenantID, ID: row.ID})
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return nil, connect.NewError(connect.CodeInternal, err)
	}
	if err == nil {
		a.svc.logSandboxEvent(functionsv1.EventKind_EVENT_KIND_SANDBOX_DELETED, row, "Deleted with its disk")
		a.svc.removeBackups(row.TenantID, row.ID)
	}
	if host != "" && host != row.Host {
		// A start placed or moved it after it was read, so that host still has it.
		if err := a.svc.removeSandbox(ctx, &sqlcgen.Sandbox{ID: row.ID, Host: host}); err != nil {
			return nil, err
		}
	}
	return connect.NewResponse(&sandboxesv1.DeleteSandboxResponse{}), nil
}

// Exec runs one command in a running sandbox, relaying the stream from the
// sandbox's host.
func (a *SandboxesService) Exec(ctx context.Context, req *connect.Request[sandboxesv1.ExecRequest], stream *connect.ServerStream[sandboxesv1.ExecResponse]) error {
	row, err := a.sandbox(ctx, req.Msg.GetSandboxId())
	if err != nil {
		return err
	}
	switch {
	case row.Status != sqlcgen.SandboxStatusRunning:
		return connect.NewError(connect.CodeFailedPrecondition, fmt.Errorf("sandbox is %s", row.Status))
	case len(req.Msg.GetCommand()) == 0:
		return connect.NewError(connect.CodeInvalidArgument, errors.New("command is required"))
	case len(req.Msg.GetStdin()) > a.svc.cfg.MaxPayloadBytes:
		return connect.NewError(connect.CodeInvalidArgument, fmt.Errorf("stdin is over %d bytes", a.svc.cfg.MaxPayloadBytes))
	case req.Msg.GetTimeoutMs() < 0:
		return connect.NewError(connect.CodeInvalidArgument, errors.New("timeout_ms is negative"))
	}
	addr := a.svc.streamAddr(row.Host)
	if addr == "" {
		return connect.NewError(connect.CodeUnavailable, fmt.Errorf("host %s, which runs the sandbox, is not reachable", row.Host))
	}
	events, err := hostv1connect.NewHostServiceClient(a.streams, "http://"+addr).Exec(ctx, connect.NewRequest(&hostv1.ExecRequest{
		SandboxId: row.ID,
		Command: &supervisorv1.ExecRequest{
			Argv:       req.Msg.GetCommand(),
			Env:        req.Msg.GetEnv(),
			WorkingDir: req.Msg.GetWorkingDir(),
			Stdin:      req.Msg.GetStdin(),
			TimeoutMs:  req.Msg.GetTimeoutMs(),
		},
	}))
	if err != nil {
		return err
	}
	defer func() { _ = events.Close() }()
	for events.Receive() {
		if out := execEvent(events.Msg().GetEvent()); out != nil {
			if err := stream.Send(out); err != nil {
				return err
			}
		}
	}
	return events.Err()
}

// execEvent is a guest's event as the API's.
func execEvent(ev *supervisorv1.ExecResponse) *sandboxesv1.ExecResponse {
	switch e := ev.GetEvent().(type) {
	case *supervisorv1.ExecResponse_Stdout:
		return &sandboxesv1.ExecResponse{Event: &sandboxesv1.ExecResponse_Stdout{Stdout: e.Stdout}}
	case *supervisorv1.ExecResponse_Stderr:
		return &sandboxesv1.ExecResponse{Event: &sandboxesv1.ExecResponse_Stderr{Stderr: e.Stderr}}
	case *supervisorv1.ExecResponse_Result:
		return &sandboxesv1.ExecResponse{Event: &sandboxesv1.ExecResponse_Result{Result: &sandboxesv1.ExecResult{
			ExitCode: e.Result.GetExitCode(),
			TimedOut: e.Result.GetTimedOut(),
		}}}
	}
	return nil
}

// sandbox reads one of the request's tenant's sandboxes.
func (a *SandboxesService) sandbox(ctx context.Context, id string) (*sqlcgen.Sandbox, error) {
	tenant, err := tenantFromContext(ctx)
	if err != nil {
		return nil, err
	}
	row, err := a.svc.store.GetSandbox(ctx, sqlcgen.GetSandboxParams{TenantID: tenant, ID: id})
	if err != nil {
		return nil, notFound(err, "sandbox %q not found", id)
	}
	return row, nil
}

// sandboxParams validates a create request and fills in its defaults.
func (s *Service) sandboxParams(tenant string, req *sandboxesv1.CreateSandboxRequest) (sqlcgen.CreateSandboxParams, error) {
	invalid := func(format string, args ...any) (sqlcgen.CreateSandboxParams, error) {
		return sqlcgen.CreateSandboxParams{}, connect.NewError(connect.CodeInvalidArgument, fmt.Errorf(format, args...))
	}
	name := strings.TrimSpace(req.GetName())
	if len(name) > maxNameLen {
		return invalid("name is longer than %d bytes", maxNameLen)
	}
	image := strings.TrimSpace(req.GetImage())
	if image == "" {
		image = s.cfg.RuntimeImagePrefix + "/" + defaultSandboxRuntime
	}
	vcpus := cmpNonZero(req.GetResources().GetVcpus(), defaultSandboxVCPUs)
	memory := cmpNonZero(req.GetResources().GetMemoryMib(), defaultSandboxMemoryMiB)
	maxDisk := s.cfg.MaxSandboxDiskMiB
	disk := cmpNonZero(req.GetDiskMib(), min(defaultSandboxDiskMiB, maxDisk))
	switch {
	case vcpus > maxVCPUs:
		return invalid("resources.vcpus exceeds the maximum of %d", maxVCPUs)
	case memory < minMemoryMiB || memory > maxMemoryMiB:
		return invalid("resources.memory_mib must be between %d and %d", minMemoryMiB, maxMemoryMiB)
	case disk < minSandboxDiskMiB || disk > maxDisk:
		return invalid("disk_mib must be between %d and %d", minSandboxDiskMiB, maxDisk)
	}
	network, err := validNetwork(req.GetNetwork())
	if err != nil {
		return sqlcgen.CreateSandboxParams{}, err
	}
	idleMs := req.GetIdleTimeoutMs()
	switch {
	case idleMs == 0:
		idleMs = s.cfg.SandboxIdleTimeout.Milliseconds()
	case idleMs < 0:
		idleMs = 0
	case idleMs < minSandboxIdleTimeout.Milliseconds() || idleMs > maxSandboxIdleTimeoutMs:
		return invalid("idle_timeout_ms must be between %d and %d", minSandboxIdleTimeout.Milliseconds(), maxSandboxIdleTimeoutMs)
	}
	env := req.GetEnv()
	if env == nil {
		env = map[string]string{}
	}
	raw, err := json.Marshal(env)
	if err != nil {
		return invalid("env: %v", err)
	}
	return sqlcgen.CreateSandboxParams{
		TenantID:      tenant,
		Name:          name,
		Image:         image,
		Vcpus:         int32(vcpus),  //nolint:gosec // bounded above
		MemoryMib:     int32(memory), //nolint:gosec // bounded above
		DiskMib:       int32(disk),   //nolint:gosec // bounded above
		Network:       int32(network),
		Env:           raw,
		IdleTimeoutMs: idleMs,
	}, nil
}

// cmpNonZero is v, or fallback when v is zero.
func cmpNonZero(v, fallback uint32) uint32 {
	if v == 0 {
		return fallback
	}
	return v
}

// startSandbox boots a sandbox that is starting and records how that went.
// It goes on when the caller goes away, so the row never stays starting.
// On failure it returns the row as recorded beside the error.
func (s *Service) startSandbox(ctx context.Context, row *sqlcgen.Sandbox) (*sqlcgen.Sandbox, error) {
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), s.cfg.BuildTimeout+s.cfg.HostWait+2*sandboxStartMargin)
	defer cancel()
	host, digest, err := s.placeSandbox(ctx, row)
	if err != nil {
		failed, ferr := s.store.SetSandboxFailed(ctx, sqlcgen.SetSandboxFailedParams{ID: row.ID, StatusMessage: err.Error(), Host: host})
		if ferr != nil {
			s.log.Warn("record failed sandbox start", "sandbox_id", row.ID, "err", ferr)
			failed = row
		} else {
			s.logSandboxEvent(functionsv1.EventKind_EVENT_KIND_SANDBOX_FAILED, failed, failed.StatusMessage)
		}
		return failed, err
	}
	running, err := s.store.SetSandboxRunning(ctx, sqlcgen.SetSandboxRunningParams{ID: row.ID, Host: host, ImageDigest: digest})
	if errors.Is(err, pgx.ErrNoRows) && s.sandboxDeleted(ctx, row) {
		// The delete may have cleaned the host before this start reached it.
		if rerr := s.removeSandbox(ctx, &sqlcgen.Sandbox{ID: row.ID, Host: host}); rerr != nil {
			s.log.Warn("remove a sandbox deleted while it started", "sandbox_id", row.ID, "host", host, "err", rerr)
		}
		return row, connect.NewError(connect.CodeAborted, errors.New("the sandbox was deleted while it started"))
	}
	if err != nil {
		return row, connect.NewError(connect.CodeInternal, fmt.Errorf("record running sandbox: %w", err))
	}
	s.logSandboxEvent(functionsv1.EventKind_EVENT_KIND_SANDBOX_STARTED, running, sandboxSize(running))
	return running, nil
}

// placeSandbox boots row on the host that holds its disk, or for a sandbox
// with none on the least loaded host that takes it. It returns the host it
// reached, which may hold a disk even when the start failed.
func (s *Service) placeSandbox(ctx context.Context, row *sqlcgen.Sandbox) (host, digest string, err error) {
	env := map[string]string{}
	if err := json.Unmarshal(row.Env, &env); err != nil {
		return "", "", connect.NewError(connect.CodeInternal, fmt.Errorf("stored env: %w", err))
	}
	req := &hostv1.StartSandboxRequest{Sandbox: &hostv1.SandboxSpec{
		Id:        row.ID,
		TenantId:  row.TenantID,
		Image:     row.Image,
		Digest:    row.ImageDigest,
		Env:       env,
		Vcpus:     uint32(row.Vcpus),     //nolint:gosec // validated at create
		MemoryMib: uint32(row.MemoryMib), //nolint:gosec // validated at create
		DiskMib:   uint32(row.DiskMib),   //nolint:gosec // validated at create
		Network:   functionsv1.Network(row.Network),
		Hostname:  sandboxHostname(row),
		// A sandbox that ran before and is on no host starts from its backup.
		Restore: row.Host == "" && row.ImageDigest != "",
		// The database stamped the claim, so starts order whichever server sends them.
		PlacedMs: row.UpdatedAt.Time.UnixMilli(),
	}}
	hosts := []string{row.Host}
	if row.Host == "" {
		s.awaitHost(ctx)
		hosts = s.hostsByLoad()
	}
	// The host the sandbox is on, until a start finds it dropped the disk.
	on := row.Host
	startCtx, cancel := context.WithTimeout(ctx, s.cfg.BuildTimeout+sandboxStartMargin)
	defer cancel()
	err = connect.NewError(connect.CodeUnavailable, errNoHosts)
	for i := 0; i < len(hosts); i++ {
		name := hosts[i]
		// Recorded first, so a start this server does not finish is found on its host.
		if on == "" {
			if herr := s.store.SetSandboxHost(ctx, sqlcgen.SetSandboxHostParams{ID: row.ID, Host: name}); herr != nil {
				return "", "", connect.NewError(connect.CodeInternal, fmt.Errorf("record the sandbox's host: %w", herr))
			}
		}
		resp := &hostv1.StartSandboxResponse{}
		rerr := s.bus.Request(startCtx, bus.HostSandboxStartSubject(name), req, resp)
		switch {
		case errors.Is(rerr, bus.ErrNoResponders):
			if on != "" {
				err = connect.NewError(connect.CodeUnavailable, fmt.Errorf("host %s, which holds the sandbox's disk, is not up", name))
			}
			continue
		case rerr != nil:
			return name, "", connect.NewError(connect.CodeUnavailable, rerr)
		case resp.GetError() == nil:
			return name, resp.GetDigest(), nil
		case on == "" && slices.Contains(hostRefusals, resp.GetError().GetCode()):
			err = hostError(resp.GetError())
			continue
		case on != "" && resp.GetError().GetCode() == hostNoDisk:
			// It dropped the disk for room and has none to restore it, so another host does.
			err = hostError(resp.GetError())
			on, req.Sandbox.Restore = "", row.ImageDigest != ""
			hosts = append(hosts[:i+1], slices.DeleteFunc(s.hostsByLoad(), func(h string) bool { return h == name })...)
			continue
		case req.GetSandbox().GetRestore():
			// The host dropped what it restored, so the next start may go anywhere.
			if herr := s.store.SetSandboxHost(ctx, sqlcgen.SetSandboxHostParams{ID: row.ID}); herr != nil {
				s.log.Warn("clear the host of a sandbox that failed to restore", "sandbox_id", row.ID, "err", herr)
			}
			return "", "", hostError(resp.GetError())
		}
		return name, "", hostError(resp.GetError())
	}
	if on == "" {
		// No host took it, so none holds a copy.
		if herr := s.store.SetSandboxHost(ctx, sqlcgen.SetSandboxHostParams{ID: row.ID}); herr != nil {
			s.log.Warn("clear the host of a sandbox no host took", "sandbox_id", row.ID, "err", herr)
		}
	}
	return "", "", err
}

// sandboxHostname is the guest's hostname: the sandbox's name when it can
// be one, otherwise the start of its id.
func sandboxHostname(row *sqlcgen.Sandbox) string {
	if hostLabel.MatchString(row.Name) {
		return row.Name
	}
	return "sandbox-" + row.ID[:min(len(row.ID), sandboxIDPrefix)]
}

// sandboxDeleted is whether row has been deleted since it was read.
func (s *Service) sandboxDeleted(ctx context.Context, row *sqlcgen.Sandbox) bool {
	deleted, err := s.store.IsSandboxDeleted(ctx, sqlcgen.IsSandboxDeletedParams{TenantID: row.TenantID, ID: row.ID})
	return errors.Is(err, pgx.ErrNoRows) || err == nil && deleted
}

// removeBackupsTimeout bounds deleting one sandbox's backups.
const removeBackupsTimeout = 5 * time.Minute

// sweepDeletedBackups deletes again the backups of sandboxes deleted within
// backupSweepWindow, for what a host was still uploading at the delete.
func (s *Service) sweepDeletedBackups(ctx context.Context) {
	if s.artifacts == nil {
		return
	}
	rows, err := s.store.ListSandboxesDeletedSince(ctx, pgtype.Timestamptz{Time: time.Now().Add(-backupSweepWindow), Valid: true})
	if err != nil {
		s.log.Warn("list deleted sandboxes", "err", err)
		return
	}
	for _, row := range rows {
		if err := backup.Remove(ctx, s.artifacts, backup.Prefix(row.TenantID, row.ID)); err != nil && ctx.Err() == nil {
			s.log.Warn("sweep sandbox backups", "sandbox_id", row.ID, "err", err)
		}
	}
}

// removeBackups deletes a deleted sandbox's backups in the background.
func (s *Service) removeBackups(tenantID, id string) {
	if s.artifacts == nil {
		return
	}
	go func() {
		ctx, cancel := context.WithTimeout(s.background, removeBackupsTimeout)
		defer cancel()
		if err := backup.Remove(ctx, s.artifacts, backup.Prefix(tenantID, id)); err != nil {
			s.log.Warn("remove sandbox backups", "sandbox_id", id, "err", err)
		}
	}()
}

// unplace leaves row, whose host is gone, to start from its backup on any
// host. It reports false when row has no backup.
func (s *Service) unplace(ctx context.Context, row *sqlcgen.Sandbox) bool {
	if s.artifacts == nil {
		return false
	}
	taken, err := backup.Latest(ctx, s.artifacts, backup.Prefix(row.TenantID, row.ID))
	if errors.Is(err, backup.ErrNone) {
		return false
	}
	if err != nil {
		// Asked again on the next round.
		s.log.Warn("look for a sandbox's backup", "sandbox_id", row.ID, "err", err)
		return true
	}
	_, err = s.store.SetSandboxHostGone(ctx, sqlcgen.SetSandboxHostGoneParams{
		ID: row.ID, Was: row.Status, Host: row.Host, BackedUpAt: pgtype.Timestamptz{Time: taken, Valid: true},
	})
	switch {
	case errors.Is(err, pgx.ErrNoRows):
	case err != nil:
		s.log.Warn("unplace sandbox", "sandbox_id", row.ID, "err", err)
	case row.Status == sqlcgen.SandboxStatusRunning:
		detail := fmt.Sprintf("Host %s is gone, starts from the backup of %s", row.Host, taken.UTC().Format(time.RFC3339))
		s.logSandboxEvent(functionsv1.EventKind_EVENT_KIND_SANDBOX_STOPPED, row, detail)
	}
	return true
}

// removeSandbox has row's host stop it and delete its disk. A host that is
// not up took its disk with it.
func (s *Service) removeSandbox(ctx context.Context, row *sqlcgen.Sandbox) error {
	if row.Host == "" {
		return nil
	}
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), sandboxStopTimeout)
	defer cancel()
	resp := &hostv1.RemoveSandboxResponse{}
	err := s.bus.Request(ctx, bus.HostSandboxRemoveSubject(row.Host), &hostv1.RemoveSandboxRequest{Id: row.ID}, resp)
	switch {
	case errors.Is(err, bus.ErrNoResponders):
		return nil
	case err != nil:
		return connect.NewError(connect.CodeUnavailable, err)
	}
	return hostError(resp.GetError())
}

// hostRequest sends req to one host and decodes its reply.
func (s *Service) hostRequest(ctx context.Context, subject, host string, req, resp proto.Message) error {
	err := s.bus.Request(ctx, subject, req, resp)
	switch {
	case errors.Is(err, bus.ErrNoResponders):
		return connect.NewError(connect.CodeUnavailable, fmt.Errorf("host %s is not up", host))
	case err != nil:
		return connect.NewError(connect.CodeUnavailable, err)
	}
	return nil
}

// hostError is a host's reply error as the API's, or nil.
func hostError(e *hostv1.Error) error {
	if e == nil {
		return nil
	}
	code := connect.CodeInternal
	switch e.GetCode() {
	case "unavailable":
		code = connect.CodeUnavailable
	case "failed_precondition":
		code = connect.CodeFailedPrecondition
	case "invalid_argument":
		code = connect.CodeInvalidArgument
	case hostNoDisk:
		code = connect.CodeResourceExhausted
	}
	return connect.NewError(code, errors.New(e.GetMessage()))
}

// streamAddr is where host serves streams, when it is up and serves any.
func (s *Service) streamAddr(host string) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	k := s.hosts[host]
	if k == nil || time.Since(k.seen) > s.cfg.HostTTL {
		return ""
	}
	return k.streamAddr
}

// sandboxProto is a stored sandbox as the API's.
func sandboxProto(row *sqlcgen.Sandbox) *sandboxesv1.Sandbox {
	env := map[string]string{}
	_ = json.Unmarshal(row.Env, &env)
	return &sandboxesv1.Sandbox{
		TenantId:      row.TenantID,
		Id:            row.ID,
		Name:          row.Name,
		Image:         row.Image,
		ImageDigest:   row.ImageDigest,
		Resources:     &functionsv1.Resources{Vcpus: uint32(row.Vcpus), MemoryMib: uint32(row.MemoryMib)}, //nolint:gosec // validated at create
		DiskMib:       uint32(row.DiskMib),                                                                //nolint:gosec // validated at create
		Network:       functionsv1.Network(row.Network),
		Env:           env,
		Status:        sandboxStatusProto(row.Status),
		StatusMessage: row.StatusMessage,
		Host:          row.Host,
		CreatedAt:     stamp(row.CreatedAt),
		UpdatedAt:     stamp(row.UpdatedAt),
		StartedAt:     stamp(row.StartedAt),
		StoppedAt:     stamp(row.StoppedAt),
		IdleTimeoutMs: row.IdleTimeoutMs,
		BackedUpAt:    stamp(row.BackedUpAt),
	}
}

func sandboxStatusProto(s sqlcgen.SandboxStatus) sandboxesv1.SandboxStatus {
	switch s {
	case sqlcgen.SandboxStatusStarting:
		return sandboxesv1.SandboxStatus_SANDBOX_STATUS_STARTING
	case sqlcgen.SandboxStatusRunning:
		return sandboxesv1.SandboxStatus_SANDBOX_STATUS_RUNNING
	case sqlcgen.SandboxStatusStopped:
		return sandboxesv1.SandboxStatus_SANDBOX_STATUS_STOPPED
	case sqlcgen.SandboxStatusFailed:
		return sandboxesv1.SandboxStatus_SANDBOX_STATUS_FAILED
	case sqlcgen.SandboxStatusLost:
		return sandboxesv1.SandboxStatus_SANDBOX_STATUS_LOST
	}
	return sandboxesv1.SandboxStatus_SANDBOX_STATUS_UNSPECIFIED
}
