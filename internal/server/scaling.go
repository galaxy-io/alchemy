package server

import (
	"context"
	"math"
	"time"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
)

// percent turns a share of one host into Demand's unit.
const percent = 100

// Scaling is the demand hosts are scaled on. KEDA's metrics-api scaler
// reads it from GET /scaling and runs Demand divided by the target
// utilization hosts. Every server gives the same answer: the queue's depth
// is read from NATS.
type Scaling struct {
	// Hosts heartbeating now, and the slots they have between them.
	Hosts int `json:"hosts"`
	Slots int `json:"slots"`
	// SlotsInUse is what hosts last reported as busy.
	SlotsInUse int `json:"slotsInUse"`
	// Waiting is invocations queued that no host holds: never taken, or
	// handed back.
	Waiting int `json:"waiting"`
	// Sandboxes is the sandboxes starting and running.
	Sandboxes int `json:"sandboxes"`
	// Builds is the versions building.
	Builds int `json:"builds"`
	// Demand is the hosts wanted right now, in percent of one host: each
	// host's busiest share of its slots, memory and vCPUs, warm instances
	// left out since a cold boot takes their room, plus what is waiting,
	// each at its function's busiest share of an average host. With no
	// host up, anything that needs one asks for one.
	Demand int `json:"demand"`
	// Keep is the hosts to keep: all of them while a sandbox runs, since
	// removing a host deletes the disks of the sandboxes on it.
	Keep int `json:"keep"`
}

// Scaling reads the queue's depth, counts the sandboxes and builds and sums
// live hosts' last heartbeats.
func (s *Service) Scaling(ctx context.Context) (Scaling, error) {
	queued, unacked, err := s.queue.Depth(ctx)
	if err != nil {
		return Scaling{}, err
	}
	sandboxes, err := s.store.CountRunningSandboxes(ctx)
	if err != nil {
		return Scaling{}, err
	}
	builds, err := s.store.CountBuildingFunctionVersions(ctx)
	if err != nil {
		return Scaling{}, err
	}
	inQueue, err := s.queue.Queued(ctx)
	if err != nil {
		return Scaling{}, err
	}
	out := Scaling{Sandboxes: int(sandboxes), Builds: int(builds)}
	var used float64
	var budget functionsv1.Host
	held := 0
	running := make(map[string]map[string]int)
	s.mu.Lock()
	for _, k := range s.hosts {
		if time.Since(k.seen) > s.cfg.HostTTL {
			continue
		}
		out.Hosts++
		out.Slots += int(k.host.GetSlots())
		out.SlotsInUse += int(k.host.GetSlotsInUse())
		// Sandboxes hold slots too.
		held += int(k.host.GetSlotsInUse()) - len(k.sandboxes)
		used += busiest(k.host)
		budget.MemoryMib += k.host.GetMemoryMib()
		budget.Vcpus += k.host.GetVcpus()
		for _, r := range k.running {
			if running[r.GetTenantId()] == nil {
				running[r.GetTenantId()] = make(map[string]int)
			}
			running[r.GetTenantId()][r.GetFunctionId()] += int(r.GetCount())
		}
	}
	s.mu.Unlock()
	// The queue keeps a handed back invocation unacked until a host takes it again.
	out.Waiting = queued + max(0, unacked-held)
	if out.Waiting > 0 && out.Slots > 0 {
		budget.Slots = int32(out.Slots / out.Hosts) //nolint:gosec // bounded by MAX_INSTANCES
		budget.MemoryMib /= int64(out.Hosts)
		budget.Vcpus /= int64(out.Hosts)
		used += float64(out.Waiting) * s.waitingShare(ctx, inQueue, running, &budget)
	}
	out.Demand = int(math.Ceil(used * percent))
	// With no host to size it by, work that needs one asks for one.
	if out.Waiting > 0 || out.Hosts == 0 && out.Sandboxes+out.Builds > 0 {
		out.Demand = max(out.Demand, 1)
	}
	if out.Sandboxes > 0 {
		out.Keep = out.Hosts
	}
	return out, nil
}

// waitingShare is the mean busiest share of avg, an average host, that a
// waiting invocation needs, from the functions with invocations queued
// beyond what runs. A function with no config counts as one slot.
func (s *Service) waitingShare(ctx context.Context, inQueue, running map[string]map[string]int, avg *functionsv1.Host) float64 {
	slot := share(1, int64(avg.GetSlots()))
	var total, waiting float64
	for tenant, functions := range inQueue {
		for function, n := range functions {
			n -= running[tenant][function]
			if n <= 0 {
				continue
			}
			need := slot
			if cfg, err := s.queue.FunctionConfig(ctx, tenant, function); err == nil && cfg.GetResources() != nil {
				r := cfg.GetResources()
				need = max(slot, share(int64(r.GetMemoryMib()), avg.GetMemoryMib()), share(int64(r.GetVcpus()), avg.GetVcpus()))
			}
			total += float64(n) * need
			waiting += float64(n)
		}
	}
	if waiting == 0 {
		return slot
	}
	return total / waiting
}

// busiest is the largest share of h's slots, memory or vCPUs in use, with
// its warm instances left out.
func busiest(h *functionsv1.Host) float64 {
	return max(
		share(int64(h.GetSlotsInUse()), int64(h.GetSlots())),
		share(h.GetMemoryMibCommitted()-h.GetMemoryMibIdle(), h.GetMemoryMib()),
		share(h.GetVcpusCommitted()-h.GetVcpusIdle(), h.GetVcpus()),
	)
}

// share is used over budget, or 0 when there is no budget.
func share(used, budget int64) float64 {
	if budget <= 0 {
		return 0
	}
	return float64(used) / float64(budget)
}
