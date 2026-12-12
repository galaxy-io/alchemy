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
	// Demand is the hosts wanted right now, in percent of one host: each
	// host's busiest share of its slots, memory and vCPUs, warm instances
	// left out since a cold boot takes their room, plus what is waiting as
	// slots of an average host.
	Demand int `json:"demand"`
}

// Scaling reads the queue's depth, counts the sandboxes and sums live
// hosts' last heartbeats.
func (s *Service) Scaling(ctx context.Context) (Scaling, error) {
	queued, unacked, err := s.queue.Depth(ctx)
	if err != nil {
		return Scaling{}, err
	}
	sandboxes, err := s.store.CountRunningSandboxes(ctx)
	if err != nil {
		return Scaling{}, err
	}
	out := Scaling{Sandboxes: int(sandboxes)}
	var used float64
	held := 0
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
	}
	s.mu.Unlock()
	// The queue keeps a handed back invocation unacked until a host takes it again.
	out.Waiting = queued + max(0, unacked-held)
	if out.Slots > 0 {
		used += float64(out.Waiting) * float64(out.Hosts) / float64(out.Slots)
	}
	out.Demand = int(math.Ceil(used * percent))
	// With no host to size it by, waiting work asks for one.
	if out.Waiting > 0 {
		out.Demand = max(out.Demand, 1)
	}
	return out, nil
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
