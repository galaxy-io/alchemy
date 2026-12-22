package host

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"net"
	"net/http"
	"os"
	"slices"
	"sync"
	"time"

	"connectrpc.com/connect"
	"github.com/google/go-containerregistry/pkg/name"
	"google.golang.org/protobuf/proto"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
	"github.com/galaxy-io/alchemy/api/host/v1/hostv1connect"
	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
	"github.com/galaxy-io/alchemy/internal/backup"
	"github.com/galaxy-io/alchemy/internal/bus"
	"github.com/galaxy-io/alchemy/internal/driver"
)

// streamHeaderTimeout bounds how long a server takes to send its headers.
const streamHeaderTimeout = 10 * time.Second

var (
	errNoSandboxes       = errors.New("this host runs no sandboxes")
	errNoDisk            = errors.New("host has no disk left for the sandbox")
	errSandboxNotRunning = errors.New("sandbox is not running on this host")
	errSandboxExited     = errors.New("sandbox exited and is still being cleaned up")
)

// liveSandbox is a sandbox this host is booting or runs. instance, digest
// and err are set once ready closes.
type liveSandbox struct {
	spec     *hostv1.SandboxSpec
	ready    chan struct{}
	instance driver.SandboxInstance
	digest   string
	err      error
	metered  time.Time
	// stopping guards gone, which is set once the instance is forgotten.
	stopping sync.Mutex
	gone     bool
}

// sandboxError is err as the reply to a server, with a code that says
// whether another host could do better.
func sandboxError(err error) *hostv1.Error {
	code := "internal"
	switch {
	case errors.Is(err, errNoDisk):
		code = codeNoDisk
	case errors.Is(err, errShuttingDown), errors.Is(err, errCommitted), errors.Is(err, errNoSlot), errors.Is(err, errSandboxExited):
		code = "unavailable"
	case errors.Is(err, errOverBudget), errors.Is(err, errNoSandboxes):
		code = "failed_precondition"
	}
	return &hostv1.Error{Code: code, Message: err.Error()}
}

// diskless turns a refusal of spec into one that lets a server move the
// sandbox, when this host dropped its disk and so has no claim on it.
func (h *Host) diskless(spec *hostv1.SandboxSpec, err error) error {
	if spec.GetDigest() == "" || h.cfg.DiskMiB == 0 {
		return err
	}
	if _, serr := os.Stat(h.sandboxer.DiskPath(spec.GetId())); !errors.Is(serr, os.ErrNotExist) {
		return err
	}
	return fmt.Errorf("%w: %w", errNoDisk, err)
}

func (h *Host) handleSandboxStart(ctx context.Context, data []byte) proto.Message {
	req := &hostv1.StartSandboxRequest{}
	if err := proto.Unmarshal(data, req); err != nil {
		return &hostv1.StartSandboxResponse{Error: &hostv1.Error{Code: "invalid_argument", Message: err.Error()}}
	}
	ctx, cancel := context.WithTimeout(ctx, h.cfg.BuildTimeout)
	defer cancel()
	start := time.Now()
	digest, err := h.startSandbox(ctx, req.GetSandbox())
	if err != nil {
		h.log.Warn("sandbox start failed", "sandbox_id", req.GetSandbox().GetId(), "err", err)
		return &hostv1.StartSandboxResponse{Error: sandboxError(err)}
	}
	h.log.Info("sandbox running", "sandbox_id", req.GetSandbox().GetId(), "digest", digest, "took", time.Since(start).Round(time.Millisecond))
	return &hostv1.StartSandboxResponse{Digest: digest}
}

func (h *Host) handleSandboxStop(ctx context.Context, data []byte) proto.Message {
	req := &hostv1.StopSandboxRequest{}
	if err := proto.Unmarshal(data, req); err != nil {
		return &hostv1.StopSandboxResponse{Error: &hostv1.Error{Code: "invalid_argument", Message: err.Error()}}
	}
	ctx, cancel := context.WithTimeout(ctx, releaseTimeout)
	defer cancel()
	stopped, err := h.stopAndBackUp(ctx, req.GetId(), time.Duration(req.GetIfIdleMs())*time.Millisecond)
	if err != nil {
		return &hostv1.StopSandboxResponse{Error: sandboxError(err)}
	}
	return &hostv1.StopSandboxResponse{Busy: !stopped}
}

func (h *Host) handleSandboxRemove(ctx context.Context, data []byte) proto.Message {
	req := &hostv1.RemoveSandboxRequest{}
	if err := proto.Unmarshal(data, req); err != nil {
		return &hostv1.RemoveSandboxResponse{Error: &hostv1.Error{Code: "invalid_argument", Message: err.Error()}}
	}
	if h.sandboxer == nil {
		return &hostv1.RemoveSandboxResponse{}
	}
	ctx, cancel := context.WithTimeout(ctx, releaseTimeout)
	defer cancel()
	if _, err := h.stopSandbox(ctx, req.GetId(), 0); err != nil {
		return &hostv1.RemoveSandboxResponse{Error: sandboxError(err)}
	}
	if _, err := h.endBackup(ctx, req.GetId()); err != nil {
		return &hostv1.RemoveSandboxResponse{Error: sandboxError(err)}
	}
	h.mu.Lock()
	delete(h.unsaved, req.GetId())
	h.mu.Unlock()
	if err := h.sandboxer.RemoveDisk(req.GetId()); err != nil {
		return &hostv1.RemoveSandboxResponse{Error: sandboxError(err)}
	}
	return &hostv1.RemoveSandboxResponse{}
}

// startSandbox boots spec in a slot of its own, within the budget,
// and returns the digest it runs. A sandbox that is booting or runs already
// is waited on instead.
func (h *Host) startSandbox(ctx context.Context, spec *hostv1.SandboxSpec) (string, error) {
	if h.sandboxer == nil {
		return "", errNoSandboxes
	}
	h.mu.Lock()
	if live := h.sandboxes[spec.GetId()]; live != nil {
		h.mu.Unlock()
		select {
		case <-live.ready:
			if live.err == nil && live.exited() {
				return "", errSandboxExited
			}
			return live.digest, live.err
		case <-ctx.Done():
			return "", ctx.Err()
		}
	}
	// A sandbox holds a slot for as long as the host knows it.
	select {
	case h.slots <- struct{}{}:
	default:
		h.mu.Unlock()
		return "", h.diskless(spec, errNoSlot)
	}
	if err := h.makeRoomLocked(ctx, needs(spec.GetMemoryMib(), spec.GetVcpus())); err != nil {
		<-h.slots
		h.mu.Unlock()
		return "", h.diskless(spec, err)
	}
	live := &liveSandbox{spec: spec, ready: make(chan struct{})}
	h.sandboxes[spec.GetId()] = live
	h.mu.Unlock()

	// The microVM is about to write the disk.
	cut, err := h.endBackup(ctx, spec.GetId())
	var in driver.SandboxInstance
	var digest string
	if err == nil {
		in, digest, err = h.bootSandbox(ctx, spec)
	}
	h.mu.Lock()
	live.instance, live.digest, live.err = in, digest, err
	if err != nil {
		h.forgetLocked(spec.GetId(), live)
	} else {
		live.metered = time.Now()
	}
	h.mu.Unlock()
	close(live.ready)
	if err == nil {
		go h.watchSandbox(spec.GetId(), live)
	} else if cut {
		// The start ended the backup, so the disk is backed up again.
		h.backUp(spec)
	}
	return digest, err
}

// forgetLocked drops live from the host and frees its slot.
func (h *Host) forgetLocked(id string, live *liveSandbox) {
	if h.sandboxes[id] == live {
		h.meterLocked(id, live, time.Now())
		delete(h.sandboxes, id)
		<-h.slots
	}
}

func (h *Host) meterLocked(id string, live *liveSandbox, now time.Time) {
	if live.metered.IsZero() {
		return
	}
	h.metrics.SandboxRan(h.background, id, live.spec.GetVcpus(), live.spec.GetMemoryMib(), now.Sub(live.metered))
	live.metered = now
}

func (h *Host) meterSandboxes(now time.Time) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for id, live := range h.sandboxes {
		h.meterLocked(id, live, now)
	}
}

// watchSandbox forgets a sandbox whose microVM went away without a stop, and backs up its disk.
func (h *Host) watchSandbox(id string, live *liveSandbox) {
	<-live.instance.Exited()
	live.stopping.Lock()
	defer live.stopping.Unlock()
	if live.gone {
		return
	}
	ctx, cancel := context.WithTimeout(context.WithoutCancel(h.background), releaseTimeout)
	defer cancel()
	live.instance.Release(ctx)
	h.mu.Lock()
	h.forgetLocked(id, live)
	// Shutdown backs it up when the host is too far gone to start one here.
	if h.layers != nil {
		h.unsaved[id] = live.spec
	}
	h.mu.Unlock()
	live.gone = true
	h.log.Warn("sandbox exited", "sandbox_id", id)
	if h.enter() {
		defer h.handlers.Done()
		h.backUp(live.spec)
	}
}

// bootSandbox resolves spec's image, at its digest once it has one, and
// boots the sandbox on its disk.
func (h *Host) bootSandbox(ctx context.Context, spec *hostv1.SandboxSpec) (in driver.SandboxInstance, digest string, err error) {
	ref, err := pinned(spec.GetImage(), spec.GetDigest())
	if err != nil {
		return nil, "", err
	}
	if err := h.claimDisk(spec); err != nil {
		return nil, "", err
	}
	defer h.unclaimDisk(spec.GetId())
	restored, err := h.restoreDisk(ctx, spec)
	if err != nil {
		return nil, "", err
	}
	defer func() {
		if err != nil && restored {
			// The server places the sandbox again, so this copy is of no use.
			_ = h.sandboxer.RemoveDisk(spec.GetId())
		}
	}()
	// Held as a build holds it, so eviction leaves the image's drive alone.
	h.drives.RLock()
	defer h.drives.RUnlock()
	img, err := h.sandboxer.Image(ctx, ref)
	if err != nil {
		return nil, "", fmt.Errorf("image: %w", err)
	}
	env := make(map[string]string, len(img.Env)+len(spec.GetEnv()))
	maps.Copy(env, img.Env)
	maps.Copy(env, spec.GetEnv())
	diskMiB := spec.GetDiskMib()
	if spec.GetDigest() != "" {
		// A sandbox that ran before starts on its disk or not at all.
		diskMiB = 0
	}
	in, err = h.sandboxer.StartSandbox(ctx, &driver.Sandbox{
		ID:         spec.GetId(),
		Digest:     img.Digest,
		Env:        env,
		WorkingDir: img.WorkingDir,
		Hostname:   spec.GetHostname(),
		VCPUs:      spec.GetVcpus(),
		MemoryMiB:  spec.GetMemoryMib(),
		DiskMiB:    diskMiB,
		Egress:     spec.GetNetwork() == functionsv1.Network_NETWORK_EGRESS,
	})
	if err != nil {
		return nil, "", err
	}
	return in, img.Digest, nil
}

// pinned is image at digest, the reference a sandbox's disk was made on.
func pinned(image, digest string) (string, error) {
	if digest == "" {
		return image, nil
	}
	ref, err := name.ParseReference(image)
	if err != nil {
		return "", fmt.Errorf("image: %w", err)
	}
	return ref.Context().Digest(digest).String(), nil
}

// stopSandbox stops id once it has booted and forgets it. The disk stays.
// A sandbox this host does not run is stopped already. With ifIdle set it
// reports false and leaves alone a sandbox idle for less than that.
func (h *Host) stopSandbox(ctx context.Context, id string, ifIdle time.Duration) (bool, error) {
	h.mu.Lock()
	live := h.sandboxes[id]
	h.mu.Unlock()
	if live == nil {
		return true, nil
	}
	select {
	case <-live.ready:
	case <-ctx.Done():
		return false, ctx.Err()
	}
	if live.err != nil {
		return true, nil
	}
	live.stopping.Lock()
	defer live.stopping.Unlock()
	if live.gone {
		return true, nil
	}
	stopped, err := live.instance.Stop(ctx, ifIdle)
	if !stopped {
		return false, err
	}
	// The microVM is gone either way, and the disk's journal covers a
	// stop that did not flush.
	if err != nil {
		h.log.Warn("sandbox stopped without a clean flush", "sandbox_id", id, "err", err)
	}
	h.mu.Lock()
	h.forgetLocked(id, live)
	h.mu.Unlock()
	live.gone = true
	h.log.Info("sandbox stopped", "sandbox_id", id)
	return true, nil
}

const (
	// backupTimeout bounds one disk backup, inside the chart's termination grace.
	backupTimeout = 8 * time.Minute
	// backupRetryInterval is how often failed disk backups are tried again.
	backupRetryInterval = 5 * time.Minute
)

// diskBackup is one backup in flight.
type diskBackup struct {
	cancel context.CancelFunc
	done   chan struct{}
}

// stopAndBackUp stops id as stopSandbox does, then backs up its disk.
func (h *Host) stopAndBackUp(ctx context.Context, id string, ifIdle time.Duration) (bool, error) {
	h.mu.Lock()
	live := h.sandboxes[id]
	h.mu.Unlock()
	stopped, err := h.stopSandbox(ctx, id, ifIdle)
	if stopped && live != nil && live.err == nil {
		h.backUp(live.spec)
	}
	return stopped, err
}

// backUp copies a stopped sandbox's disk to the artifacts bucket in the
// background. The disk stays in unsaved until a backup of it ends well.
func (h *Host) backUp(spec *hostv1.SandboxSpec) {
	if h.layers == nil {
		return
	}
	id := spec.GetId()
	ctx, cancel := context.WithTimeout(context.WithoutCancel(h.background), backupTimeout)
	b := &diskBackup{cancel: cancel, done: make(chan struct{})}
	h.mu.Lock()
	// A sandbox that started again writes the disk, and its own stop backs it up.
	if h.sandboxes[id] != nil {
		delete(h.unsaved, id)
	} else {
		h.unsaved[id] = spec
	}
	if h.backups[id] != nil || h.sandboxes[id] != nil {
		h.mu.Unlock()
		cancel()
		return
	}
	h.backups[id] = b
	h.mu.Unlock()
	h.tasks.Go(func() {
		defer close(b.done)
		defer func() {
			cancel()
			h.mu.Lock()
			delete(h.backups, id)
			h.mu.Unlock()
		}()
		start := time.Now()
		stats, err := backup.Save(ctx, h.layers, backup.Prefix(spec.GetTenantId(), id), h.sandboxer.DiskPath(id), spec.GetPlacedMs())
		if errors.Is(err, backup.ErrSuperseded) {
			// Another host runs the sandbox since, so this copy is of no use.
			h.mu.Lock()
			delete(h.unsaved, id)
			h.mu.Unlock()
			h.log.Warn("a later start backed the sandbox up, dropping this disk", "sandbox_id", id)
			if err := h.sandboxer.RemoveDisk(id); err != nil {
				h.log.Warn("drop superseded sandbox disk", "sandbox_id", id, "err", err)
			}
			return
		}
		if err != nil {
			h.log.Warn("sandbox disk backup failed", "sandbox_id", id, "err", err)
			return
		}
		took := time.Since(start)
		h.mu.Lock()
		delete(h.unsaved, id)
		h.mu.Unlock()
		// A start cancels the backup before it writes, so the disk is as saved.
		if err := h.sandboxer.MarkDiskSaved(id); err != nil {
			h.log.Warn("mark sandbox disk saved", "sandbox_id", id, "err", err)
		}
		h.log.Info("sandbox disk backed up", "sandbox_id", id, "blocks", stats.Blocks, "uploaded", stats.Uploaded, "took", took.Round(time.Millisecond))
		h.emit(&functionsv1.Event{
			Kind: functionsv1.EventKind_EVENT_KIND_SANDBOX_BACKED_UP, TenantId: spec.GetTenantId(), SandboxId: id,
			DurationUs: took.Microseconds(),
			Detail:     fmt.Sprintf("Disk backed up, %d MiB changed", stats.UploadedBytes/bytesPerMiB),
		})
	})
}

// endBackup cancels id's backup and waits for it to end. It reports
// whether one ran, and fails when ctx ends first.
func (h *Host) endBackup(ctx context.Context, id string) (bool, error) {
	h.mu.Lock()
	b := h.backups[id]
	h.mu.Unlock()
	if b == nil {
		return false, nil
	}
	b.cancel()
	select {
	case <-b.done:
		return true, nil
	case <-ctx.Done():
		return true, fmt.Errorf("end the disk backup: %w", ctx.Err())
	}
}

// codeNoDisk is the reply of a host whose disk budget has no room for a sandbox's disk.
const codeNoDisk = "resource_exhausted"

// diskUse is the disk a host has committed.
type diskUse struct {
	cacheBytes, sandboxBytes int64
	disks                    []driver.SandboxDisk
}

// diskCommitted is the caches as they are, every sandbox disk at its full
// size and what starts hold for disks they have yet to make.
func (h *Host) diskCommitted() diskUse {
	if h.sandboxer == nil {
		return diskUse{}
	}
	usage := h.sandboxer.DiskUsage()
	use := diskUse{cacheBytes: usage.CacheBytes, disks: usage.Disks}
	made := make(map[string]bool, len(usage.Disks))
	for _, d := range usage.Disks {
		use.sandboxBytes += d.SizeBytes
		made[d.ID] = true
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	for id, bytes := range h.diskClaims {
		if !made[id] {
			use.sandboxBytes += bytes
		}
	}
	return use
}

// claimDisk holds room in the disk budget for the disk spec's start makes
// here. Short of room, it drops the backed up disks of stopped sandboxes,
// longest unused first, which their next start restores.
func (h *Host) claimDisk(spec *hostv1.SandboxSpec) error {
	if h.cfg.DiskMiB == 0 {
		return nil
	}
	h.diskMu.Lock()
	defer h.diskMu.Unlock()
	use := h.diskCommitted()
	if slices.ContainsFunc(use.disks, func(d driver.SandboxDisk) bool { return d.ID == spec.GetId() }) {
		return nil
	}
	need, budget := int64(spec.GetDiskMib())*bytesPerMiB, h.cfg.DiskMiB*bytesPerMiB
	committed := use.cacheBytes + use.sandboxBytes
	slices.SortFunc(use.disks, func(a, b driver.SandboxDisk) int { return a.UsedAt.Compare(b.UsedAt) })
	droppable := func(d driver.SandboxDisk) bool { return d.Saved && !h.usesDisk(d.ID) }
	free := budget - committed
	for _, d := range use.disks {
		if droppable(d) {
			free += d.SizeBytes
		}
	}
	// Dropping every disk it may still leaves too little, so none is dropped.
	if free < need {
		return fmt.Errorf("%w (%d MiB wanted, %d of %d MiB committed)", errNoDisk, need/bytesPerMiB, committed/bytesPerMiB, h.cfg.DiskMiB)
	}
	for _, d := range use.disks {
		if committed+need <= budget {
			break
		}
		if !droppable(d) {
			continue
		}
		if err := h.sandboxer.RemoveDisk(d.ID); err != nil {
			h.log.Warn("drop sandbox disk", "sandbox_id", d.ID, "err", err)
			continue
		}
		committed -= d.SizeBytes
		h.log.Info("dropped a backed up sandbox disk for room", "sandbox_id", d.ID, "disk_mib", d.SizeBytes/bytesPerMiB, "unused_since", d.UsedAt.UTC().Format(time.RFC3339))
	}
	if committed+need > budget {
		return fmt.Errorf("%w (%d MiB wanted, %d of %d MiB committed)", errNoDisk, need/bytesPerMiB, committed/bytesPerMiB, h.cfg.DiskMiB)
	}
	h.mu.Lock()
	h.diskClaims[spec.GetId()] = need
	h.mu.Unlock()
	return nil
}

// unclaimDisk ends id's hold, whose disk is by now made or never will be.
func (h *Host) unclaimDisk(id string) {
	// Taken so no claim reads between the disk's making and this.
	h.diskMu.Lock()
	defer h.diskMu.Unlock()
	h.mu.Lock()
	delete(h.diskClaims, id)
	h.mu.Unlock()
}

// usesDisk is whether a sandbox that is starting or running, or a backup, has id's disk open.
func (h *Host) usesDisk(id string) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.sandboxes[id] != nil || h.backups[id] != nil
}

// restoreDisk rebuilds spec's disk from its backup when this host lacks it or must not trust its own.
func (h *Host) restoreDisk(ctx context.Context, spec *hostv1.SandboxSpec) (bool, error) {
	if spec.GetDigest() == "" {
		return false, nil
	}
	if h.layers == nil {
		if spec.GetRestore() {
			return false, errors.New("this host has no artifacts bucket to restore the disk from")
		}
		return false, nil
	}
	file := h.sandboxer.DiskPath(spec.GetId())
	if _, err := os.Stat(file); err == nil && !spec.GetRestore() {
		return false, nil
	}
	start := time.Now()
	taken, err := backup.Restore(ctx, h.layers, backup.Prefix(spec.GetTenantId(), spec.GetId()), file)
	if errors.Is(err, backup.ErrNone) && !spec.GetRestore() {
		// The driver then says the sandbox has no disk here.
		return false, nil
	}
	if err != nil {
		return false, fmt.Errorf("restore disk: %w", err)
	}
	h.log.Info("sandbox disk restored", "sandbox_id", spec.GetId(), "backup", taken.UTC().Format(time.RFC3339), "took", time.Since(start).Round(time.Millisecond))
	return true, nil
}

// sandboxLease is how long the host runs sandboxes without the bus, which
// leaves their stops time before a server lets them start elsewhere.
const sandboxLease = bus.SandboxHostGrace - releaseTimeout

// fenceSandboxes stops every sandbox once the bus has not heard the host for sandboxLease.
func (h *Host) fenceSandboxes(unheard time.Duration) {
	h.mu.Lock()
	n := len(h.sandboxes)
	h.mu.Unlock()
	if unheard <= sandboxLease || n == 0 {
		return
	}
	h.log.Warn("bus out of reach, stopping sandboxes before a server starts them elsewhere", "sandboxes", n, "unheard", unheard.Round(time.Second))
	h.stopSandboxes()
}

// stopSandboxes stops every sandbox, so each disk is flushed and backed up
// before the host exits, with the disks earlier backups missed.
func (h *Host) stopSandboxes() {
	h.mu.Lock()
	ids := slices.Collect(maps.Keys(h.sandboxes))
	h.mu.Unlock()
	ctx, cancel := context.WithTimeout(context.WithoutCancel(h.background), releaseTimeout)
	defer cancel()
	var wg sync.WaitGroup
	for _, id := range ids {
		wg.Go(func() { _, _ = h.stopAndBackUp(ctx, id, 0) })
	}
	wg.Wait()
	h.retryBackups()
}

// retryBackups backs up again every disk whose last backup did not end well.
func (h *Host) retryBackups() {
	h.mu.Lock()
	specs := slices.Collect(maps.Values(h.unsaved))
	h.mu.Unlock()
	for _, spec := range specs {
		h.backUp(spec)
	}
}

// runningSandboxes is the ids of the sandboxes that have booted, sorted.
func (h *Host) runningSandboxes() []string {
	h.mu.Lock()
	defer h.mu.Unlock()
	var ids []string
	for id, live := range h.sandboxes {
		if live.booted() {
			ids = append(ids, id)
		}
	}
	slices.Sort(ids)
	return ids
}

// booted reports whether the sandbox runs, as opposed to booting or exited.
func (live *liveSandbox) booted() bool {
	select {
	case <-live.ready:
		return live.err == nil && !live.exited()
	default:
		return false
	}
}

// exited reports whether the microVM of a sandbox that booted is gone.
func (live *liveSandbox) exited() bool {
	select {
	case <-live.instance.Exited():
		return true
	default:
		return false
	}
}

// sandboxInstance returns the running sandbox id.
func (h *Host) sandboxInstance(id string) (driver.SandboxInstance, error) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if live := h.sandboxes[id]; live != nil && live.booted() {
		return live.instance, nil
	}
	return nil, errSandboxNotRunning
}

// serveStreams serves HostService on StreamAddr until stop is called.
func (h *Host) serveStreams() (stop func(), err error) {
	if h.cfg.StreamAddr == "" {
		return func() {}, nil
	}
	ln, err := net.Listen("tcp", h.cfg.StreamAddr)
	if err != nil {
		return nil, fmt.Errorf("stream port: %w", err)
	}
	mux := http.NewServeMux()
	mux.Handle(hostv1connect.NewHostServiceHandler(streams{host: h}, connect.WithReadMaxBytes(bus.MaxRequestBytes)))
	// Unencrypted HTTP/2, as the server's own port serves.
	protocols := new(http.Protocols)
	protocols.SetHTTP1(true)
	protocols.SetUnencryptedHTTP2(true)
	srv := &http.Server{Handler: mux, Protocols: protocols, ReadHeaderTimeout: streamHeaderTimeout}
	go func() { _ = srv.Serve(ln) }()
	h.log.Info("host streams listening", "addr", ln.Addr().String(), "advertised", h.cfg.StreamAdvertise)
	return func() { _ = srv.Close() }, nil
}

// streams is HostService: what servers reach on the host's own port.
type streams struct {
	hostv1connect.UnimplementedHostServiceHandler

	host *Host
}

// Exec runs one command in a sandbox and relays its events.
func (s streams) Exec(ctx context.Context, req *connect.Request[hostv1.ExecRequest], stream *connect.ServerStream[hostv1.ExecResponse]) error {
	in, err := s.host.sandboxInstance(req.Msg.GetSandboxId())
	if err != nil {
		return connect.NewError(connect.CodeFailedPrecondition, err)
	}
	send := func(ev *supervisorv1.ExecResponse) error {
		return stream.Send(&hostv1.ExecResponse{Event: ev})
	}
	stdout := eventWriter(func(p []byte) error {
		return send(&supervisorv1.ExecResponse{Event: &supervisorv1.ExecResponse_Stdout{Stdout: p}})
	})
	stderr := eventWriter(func(p []byte) error {
		return send(&supervisorv1.ExecResponse{Event: &supervisorv1.ExecResponse_Stderr{Stderr: p}})
	})
	result, err := in.Exec(ctx, req.Msg.GetCommand(), stdout, stderr)
	if err != nil {
		return err
	}
	return send(&supervisorv1.ExecResponse{Event: &supervisorv1.ExecResponse_Result{Result: result}})
}

// OpenShell runs a terminal session in a sandbox and relays its events.
func (s streams) OpenShell(ctx context.Context, req *connect.Request[hostv1.OpenShellRequest], stream *connect.ServerStream[hostv1.OpenShellResponse]) error {
	in, err := s.host.sandboxInstance(req.Msg.GetSandboxId())
	if err != nil {
		return connect.NewError(connect.CodeFailedPrecondition, err)
	}
	return in.OpenShell(ctx, req.Msg.GetShell(), func(ev *supervisorv1.OpenShellResponse) error {
		return stream.Send(&hostv1.OpenShellResponse{Event: ev})
	})
}

// WriteShell types into a terminal session of a sandbox.
func (s streams) WriteShell(ctx context.Context, req *connect.Request[hostv1.WriteShellRequest]) (*connect.Response[hostv1.WriteShellResponse], error) {
	in, err := s.host.sandboxInstance(req.Msg.GetSandboxId())
	if err != nil {
		return nil, connect.NewError(connect.CodeFailedPrecondition, err)
	}
	if err := in.WriteShell(ctx, req.Msg.GetWrite()); err != nil {
		return nil, err
	}
	return connect.NewResponse(&hostv1.WriteShellResponse{}), nil
}

// ResizeShell resizes a terminal session of a sandbox.
func (s streams) ResizeShell(ctx context.Context, req *connect.Request[hostv1.ResizeShellRequest]) (*connect.Response[hostv1.ResizeShellResponse], error) {
	in, err := s.host.sandboxInstance(req.Msg.GetSandboxId())
	if err != nil {
		return nil, connect.NewError(connect.CodeFailedPrecondition, err)
	}
	if err := in.ResizeShell(ctx, req.Msg.GetResize()); err != nil {
		return nil, err
	}
	return connect.NewResponse(&hostv1.ResizeShellResponse{}), nil
}

// eventWriter sends each write as one event.
type eventWriter func(p []byte) error

func (w eventWriter) Write(p []byte) (int, error) {
	if err := w(p); err != nil {
		return 0, err
	}
	return len(p), nil
}

// Stats reads what a sandbox uses right now.
func (s streams) Stats(ctx context.Context, req *connect.Request[hostv1.StatsRequest]) (*connect.Response[hostv1.StatsResponse], error) {
	in, err := s.host.sandboxInstance(req.Msg.GetSandboxId())
	if err != nil {
		return nil, connect.NewError(connect.CodeFailedPrecondition, err)
	}
	stats, err := in.Stats(ctx)
	if err != nil {
		return nil, err
	}
	return connect.NewResponse(&hostv1.StatsResponse{Stats: stats}), nil
}
