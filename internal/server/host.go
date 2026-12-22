package server

import (
	"cmp"
	"context"
	"fmt"
	"slices"
	"sort"
	"strings"
	"time"

	"connectrpc.com/connect"
	"google.golang.org/protobuf/proto"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
	"github.com/galaxy-io/alchemy/datastore/postgres/sqlcgen"
	"github.com/galaxy-io/alchemy/internal/bus"
	"github.com/galaxy-io/alchemy/internal/sealed"
)

// knownHost is what a host last said about itself.
type knownHost struct {
	host      *functionsv1.Host
	artifacts map[string]*hostv1.ArtifactState // what it holds, by artifact id
	running   []*hostv1.FunctionRunning        // what it runs, by function
	sandboxes map[string]bool                  // the sandboxes it runs, by id
	// streamAddr is where it serves streams; empty when it serves none.
	streamAddr string
	seen       time.Time
	// secretsKey is the public key its secret values are sealed to.
	secretsKey *sealed.PublicKey
}

// knownServer is what another server last said about itself.
type knownServer struct {
	seen time.Time
}

// serverHeartbeatInterval is how often a server announces itself.
const serverHeartbeatInterval = 2 * time.Second

// serverSecretsQueue shares host secret fetches across server replicas so one
// server answers each request instead of every replica reading the secret store.
const serverSecretsQueue = "servers"

// listen subscribes to what hosts and other servers publish: every host's
// and server's heartbeats, the progress hosts report on this server's
// invocations, and other servers' requests for the invocations it holds.
func (s *Service) listen() error {
	subs := []struct {
		subject string
		queue   string
		handler bus.Handler
		serve   bool
	}{
		{bus.HeartbeatWildcard, "", s.onHeartbeat, false},
		{bus.ServerHeartbeatWildcard, "", s.onServerHeartbeat, false},
		{bus.ServerStateSubject(s.cfg.Name), "", s.onInvocationState, false},
		{bus.ServerResultSubject(s.cfg.Name), "", s.onResult, false},
		{bus.ServerInvocationsSubject, "", s.handleActiveInvocations, true},
		{bus.HostEventsSubject, hostEventsQueue, s.onHostEvent, false},
		{bus.ServerSecretsSubject, serverSecretsQueue, s.handleSecrets, true},
	}
	for _, sb := range subs {
		var sub *bus.Subscription
		var err error
		if sb.serve {
			sub, err = s.bus.Serve(s.background, sb.subject, sb.queue, sb.handler)
		} else {
			sub, err = s.bus.Subscribe(s.background, sb.subject, sb.queue, sb.handler)
		}
		if err != nil {
			for _, sub := range s.subs {
				sub.Unsubscribe()
			}
			s.subs = nil
			return err
		}
		s.subs = append(s.subs, sub)
	}
	return nil
}

// heartbeat announces this server until the service stops, and lets go of
// invocations that ended a while ago.
func (s *Service) heartbeat() {
	ticker := time.NewTicker(serverHeartbeatInterval)
	defer ticker.Stop()
	for {
		s.tracker.forget(time.Now())
		hb := &hostv1.ServerHeartbeat{Name: s.cfg.Name}
		if err := s.bus.Publish(bus.ServerHeartbeatSubject(s.cfg.Name), hb); err != nil {
			s.log.Warn("heartbeat", "err", err)
		}
		select {
		case <-s.background.Done():
			return
		case <-ticker.C:
		}
	}
}

func (s *Service) onServerHeartbeat(_ context.Context, data []byte) proto.Message {
	msg := &hostv1.ServerHeartbeat{}
	if err := proto.Unmarshal(data, msg); err != nil || msg.GetName() == "" {
		return nil
	}
	s.mu.Lock()
	s.servers[msg.GetName()] = &knownServer{seen: time.Now()}
	s.mu.Unlock()
	return nil
}

// liveServers returns the other servers heard from within HostTTL.
func (s *Service) liveServers() []string {
	s.mu.Lock()
	defer s.mu.Unlock()
	var out []string
	for name, k := range s.servers {
		if time.Since(k.seen) > s.cfg.HostTTL {
			delete(s.servers, name)
			continue
		}
		if name != s.cfg.Name {
			out = append(out, name)
		}
	}
	return out
}

func (s *Service) onHeartbeat(_ context.Context, data []byte) proto.Message {
	msg := &hostv1.Heartbeat{}
	if err := proto.Unmarshal(data, msg); err != nil || msg.GetHost() == nil {
		return nil
	}
	if msg.GetDraining() {
		s.mu.Lock()
		s.draining[msg.GetHost().GetHostname()] = time.Now()
		s.mu.Unlock()
		return nil
	}
	artifacts := make(map[string]*hostv1.ArtifactState, len(msg.GetArtifacts()))
	for _, st := range msg.GetArtifacts() {
		artifacts[st.GetId()] = st
	}
	var secretsKey *sealed.PublicKey
	if raw := msg.GetSecretsKey(); len(raw) > 0 {
		var err error
		if secretsKey, err = sealed.ParsePublic(raw); err != nil {
			s.log.Warn("invalid host secrets key", "host", msg.GetHost().GetHostname(), "err", err)
		}
	}
	sandboxes := make(map[string]bool, len(msg.GetSandboxes()))
	for _, id := range msg.GetSandboxes() {
		sandboxes[id] = true
	}
	s.mu.Lock()
	delete(s.draining, msg.GetHost().GetHostname())
	s.hosts[msg.GetHost().GetHostname()] = &knownHost{
		host:       msg.GetHost(),
		artifacts:  artifacts,
		running:    msg.GetRunning(),
		sandboxes:  sandboxes,
		streamAddr: msg.GetStreamAddr(),
		seen:       time.Now(),
		secretsKey: secretsKey,
	}
	s.mu.Unlock()
	return nil
}

// onInvocationState moves one of this server's invocations to STARTING or
// RUNNING as the host reports it, and back to PENDING with the error when
// an attempt fails, for the live streams. The terminal state comes with the
// invoke reply. A report for an invocation that has already ended, or about
// an earlier attempt, is dropped.
func (s *Service) onInvocationState(_ context.Context, data []byte) proto.Message {
	ev := &hostv1.InvocationEvent{}
	if err := proto.Unmarshal(data, ev); err != nil {
		return nil
	}
	inv := s.tracker.update(ev.GetInvocationId(), func(inv *functionsv1.Invocation) {
		if terminal(inv.GetStatus()) {
			return
		}
		if h := ev.GetHost(); h != "" {
			inv.Host = h
		}
		if ev.GetAttempts() < inv.GetAttempts() {
			return
		}
		switch ev.GetStatus() {
		case functionsv1.InvocationStatus_INVOCATION_STATUS_PENDING:
			inv.Status = ev.GetStatus()
			inv.Attempts = ev.GetAttempts()
			inv.Error = ev.GetError()
			inv.PlatformError = ev.GetPlatformError()
			inv.InstanceId = ""
		case functionsv1.InvocationStatus_INVOCATION_STATUS_STARTING:
			if inv.GetStatus() == functionsv1.InvocationStatus_INVOCATION_STATUS_PENDING {
				inv.Status = ev.GetStatus()
				inv.Attempts = ev.GetAttempts()
			}
		case functionsv1.InvocationStatus_INVOCATION_STATUS_RUNNING:
			inv.Status = ev.GetStatus()
			inv.Attempts = ev.GetAttempts()
			inv.Error, inv.PlatformError = nil, ""
			inv.StartKind = ev.GetStartKind()
			inv.InstanceId = ev.GetInstanceId()
			inv.StartedAt = time.Now().UnixMilli()
			inv.Stats = &functionsv1.InvocationStats{StartKind: ev.GetStartKind(), AcquireUs: ev.GetAcquireUs()}
		}
	})
	if inv != nil {
		s.publishInvocation(inv)
	}
	return nil
}

// liveHosts returns hosts heard from within HostTTL, by name.
func (s *Service) liveHosts() []*functionsv1.Host {
	s.mu.Lock()
	defer s.mu.Unlock()
	var out []*functionsv1.Host
	for name, k := range s.hosts {
		if time.Since(k.seen) > s.cfg.HostTTL {
			delete(s.hosts, name)
			continue
		}
		out = append(out, k.host)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].GetHostname() < out[j].GetHostname() })
	return out
}

// ListInstances asks every host what it is running and names the function
// and version behind each artifact.
func (s *Service) ListInstances(ctx context.Context, req *connect.Request[functionsv1.ListInstancesRequest]) (*connect.Response[functionsv1.ListInstancesResponse], error) {
	tenant, err := tenantFromContext(ctx)
	if err != nil {
		return nil, err
	}
	replies, err := s.bus.Gather(ctx, bus.InstancesSubject, &hostv1.ListInstancesRequest{}, s.cfg.GatherWindow,
		func() proto.Message { return &hostv1.ListInstancesResponse{} })
	if err != nil {
		return nil, connect.NewError(connect.CodeUnavailable, err)
	}
	resp := &functionsv1.ListInstancesResponse{}
	for _, r := range replies {
		for _, in := range r.(*hostv1.ListInstancesResponse).GetInstances() {
			// Hosts name the function and version each instance runs, which
			// holds for an artifact a resource change derived and no version
			// stores.
			if in.GetTenantId() != tenant {
				continue
			}
			if req.Msg.GetFunctionId() != "" && in.GetFunctionId() != req.Msg.GetFunctionId() {
				continue
			}
			resp.Instances = append(resp.Instances, in)
		}
	}
	sort.Slice(resp.Instances, func(i, j int) bool { return resp.Instances[i].GetStartedAt() < resp.Instances[j].GetStartedAt() })
	return connect.NewResponse(resp), nil
}

// ListHosts returns every live host, by hostname.
func (s *Service) ListHosts(ctx context.Context, _ *connect.Request[functionsv1.ListHostsRequest]) (*connect.Response[functionsv1.ListHostsResponse], error) {
	hosts, err := s.nameImages(ctx, s.liveHosts())
	if err != nil {
		return nil, err
	}
	resp := &functionsv1.ListHostsResponse{Hosts: hosts}
	if len(hosts) == 0 && s.cfg.HostWait > 0 {
		resp.Demand = functionsv1.HostDemand_HOST_DEMAND_IDLE
		scaling, err := s.Scaling(ctx)
		if err != nil {
			return nil, connect.NewError(connect.CodeUnavailable, err)
		}
		if scaling.Demand > 0 {
			resp.Demand = functionsv1.HostDemand_HOST_DEMAND_WAITING
		}
	}
	return connect.NewResponse(resp), nil
}

// GetHost returns one live host by hostname, or the first when none is named.
func (s *Service) GetHost(ctx context.Context, req *connect.Request[functionsv1.GetHostRequest]) (*connect.Response[functionsv1.GetHostResponse], error) {
	hostname := strings.TrimSpace(req.Msg.GetHostname())
	live := s.liveHosts()
	if hostname == "" && len(live) == 0 {
		return nil, connect.NewError(connect.CodeUnavailable, errNoHosts)
	}
	for _, host := range live {
		if hostname != "" && host.GetHostname() != hostname {
			continue
		}
		hosts, err := s.nameImages(ctx, []*functionsv1.Host{host})
		if err != nil {
			return nil, err
		}
		return connect.NewResponse(&functionsv1.GetHostResponse{Host: hosts[0]}), nil
	}
	return nil, connect.NewError(connect.CodeNotFound, fmt.Errorf("host %q is not live", hostname))
}

// nameImages returns copies of hosts with their cached images named after
// the tenant's own functions and sandboxes, those the caller may read.
func (s *Service) nameImages(ctx context.Context, hosts []*functionsv1.Host) ([]*functionsv1.Host, error) {
	tenant, err := tenantFromContext(ctx)
	if err != nil {
		return nil, err
	}
	digests := []string{}
	for _, host := range hosts {
		for _, img := range host.GetImages() {
			if !slices.Contains(digests, img.GetDigest()) {
				digests = append(digests, img.GetDigest())
			}
		}
	}
	if len(digests) == 0 {
		return hosts, nil
	}
	rows, err := s.store.ListImageReferences(ctx, sqlcgen.ListImageReferencesParams{TenantID: tenant, Digests: digests})
	if err != nil {
		return nil, connect.NewError(connect.CodeInternal, err)
	}
	if rows, err = s.readableReferences(ctx, rows); err != nil {
		return nil, err
	}
	byDigest := make(map[string][]*sqlcgen.ListImageReferencesRow, len(digests))
	for _, row := range rows {
		byDigest[row.Digest] = append(byDigest[row.Digest], row)
	}
	out := make([]*functionsv1.Host, len(hosts))
	for i, host := range hosts {
		out[i] = proto.CloneOf(host)
		for _, img := range out[i].GetImages() {
			for _, row := range byDigest[img.GetDigest()] {
				s.nameImage(img, host.GetHostname(), row)
			}
		}
	}
	return out, nil
}

// nameImage adds to img what row says about it, and who uses it when that
// is on host now.
func (s *Service) nameImage(img *functionsv1.HostImage, host string, row *sqlcgen.ListImageReferencesRow) {
	if img.GetImage() == "" {
		img.Image = row.Image
		img.Kind = functionsv1.HostImageKind_HOST_IMAGE_KIND_FUNCTION
		if row.IsSandbox {
			img.Kind = functionsv1.HostImageKind_HOST_IMAGE_KIND_SANDBOX
		}
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	known := s.hosts[host]
	if known == nil {
		return
	}
	held := known.sandboxes[row.UsedID]
	if !row.IsSandbox {
		state := known.artifacts[row.UsedID]
		held = state.GetIdle()+state.GetBusy() > 0
	}
	name := cmp.Or(row.UsedBy, row.UsedID)
	if held && !slices.Contains(img.UsedBy, name) {
		img.UsedBy = append(img.UsedBy, name)
	}
}
