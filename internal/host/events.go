package host

import (
	"fmt"
	"path/filepath"
	"strings"
	"time"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
	"github.com/galaxy-io/alchemy/internal/bus"
)

const (
	// memoryHighPercent is the share of the memory budget in use that is an
	// event, and memoryClearPercent the one that ends it.
	memoryHighPercent  = 80
	memoryClearPercent = 70
	// digestPrefix is how much of an image's digest an event shows.
	digestPrefix = len("sha256:") + 12
)

// Why an instance was released.
const (
	releasedIdle     = "Idle for %.3g minutes"
	releasedRoom     = "Made room for other work"
	releasedOld      = "Version no longer used"
	releasedDraining = "Host is shutting down"
	releasedUnkept   = "Not kept warm"
)

// watched is what the heartbeat last saw, to tell what changed.
type watched struct {
	images     map[string]bool // nil until the first heartbeat
	memoryHigh bool
}

// emit publishes ev as this host's. Losing one never holds up work.
func (h *Host) emit(ev *functionsv1.Event) {
	ev.Host = h.cfg.Name
	ev.CreatedAt = time.Now().UnixMilli()
	if err := h.bus.Publish(bus.HostEventsSubject, ev); err != nil {
		h.log.Warn("publish event", "kind", ev.GetKind(), "err", err)
	}
}

// emitInstance publishes what happened to an instance of a.
func (h *Host) emitInstance(kind functionsv1.EventKind, a *hostv1.Artifact, ev *functionsv1.Event) {
	ev.Kind = kind
	ev.TenantId = a.GetTenantId()
	ev.FunctionId = a.GetFunctionId()
	ev.Version = a.GetVersion()
	h.emit(ev)
}

func (h *Host) emitReleased(live *liveInstance, why string) {
	h.emitInstance(functionsv1.EventKind_EVENT_KIND_INSTANCE_RELEASED, live.artifact, &functionsv1.Event{Detail: why})
}

// emitJoined publishes that the host serves.
func (h *Host) emitJoined() {
	info := h.driver.Info(h.background)
	var kernel string
	if info.Kernel != "" {
		kernel = filepath.Base(info.Kernel)
	}
	var parts []string
	for _, part := range []string{info.FirecrackerVersion, kernel} {
		if part != "" {
			parts = append(parts, part)
		}
	}
	h.emit(&functionsv1.Event{Kind: functionsv1.EventKind_EVENT_KIND_HOST_JOINED, Detail: strings.Join(parts, ", ")})
}

// emitChanges publishes the images cached since the last heartbeat, and
// memory use going high. Only the heartbeat loop calls it.
func (h *Host) emitChanges(host *functionsv1.Host) {
	images := make(map[string]bool, len(host.GetImages()))
	for _, img := range host.GetImages() {
		images[img.GetDigest()] = true
		if h.watched.images != nil && !h.watched.images[img.GetDigest()] {
			digest := img.GetDigest()
			h.emit(&functionsv1.Event{
				Kind:   functionsv1.EventKind_EVENT_KIND_IMAGE_CACHED,
				Detail: fmt.Sprintf("%s, %d MiB", digest[:min(len(digest), digestPrefix)], img.GetSizeBytes()/bytesPerMiB),
			})
		}
	}
	h.watched.images = images

	budget := host.GetMemoryMib()
	if budget <= 0 {
		return
	}
	busy := host.GetMemoryMibCommitted() - host.GetMemoryMibIdle()
	percent := busy * 100 / budget
	switch {
	case percent >= memoryHighPercent && !h.watched.memoryHigh:
		h.watched.memoryHigh = true
		h.emit(&functionsv1.Event{
			Kind:   functionsv1.EventKind_EVENT_KIND_HOST_MEMORY_HIGH,
			Detail: fmt.Sprintf("%d of %d MiB in use", busy, budget),
		})
	case percent < memoryClearPercent:
		h.watched.memoryHigh = false
	}
}
