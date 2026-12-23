package server

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"slices"
	"strings"
	"time"

	"connectrpc.com/connect"
	"google.golang.org/protobuf/reflect/protoreflect"

	"github.com/galaxy-io/latchkey"
	latchkeyv1 "github.com/galaxy-io/latchkey/api/latchkey/v1"
	authv1 "github.com/galaxy-io/modules/identity/auth/v1"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	metricsv1 "github.com/galaxy-io/alchemy/api/metrics/v1"
	sandboxesv1 "github.com/galaxy-io/alchemy/api/sandboxes/v1"
	"github.com/galaxy-io/alchemy/datastore/postgres/sqlcgen"
)

// LatchkeyDomain is the domain alchemy registers its kinds under.
const LatchkeyDomain = "alchemy"

// The kinds the server checks in code, by their full names.
const (
	functionKind   = LatchkeyDomain + ".function"
	invocationKind = LatchkeyDomain + ".invocation"
	sandboxKind    = LatchkeyDomain + ".sandbox"
	hostKind       = LatchkeyDomain + ".host"
)

// LatchkeyServices are the public Connect services the server mounts. Host
// and supervisor are the server's internal contracts and are never public.
func LatchkeyServices() []protoreflect.ServiceDescriptor {
	return []protoreflect.ServiceDescriptor{
		functionsv1.File_functions_v1_service_proto.Services().ByName("FunctionsService"),
		sandboxesv1.File_sandboxes_v1_service_proto.Services().ByName("SandboxesService"),
		metricsv1.File_metrics_v1_metrics_proto.Services().ByName("MetricsService"),
		authv1.File_auth_v1_service_proto.Services().ByName("AuthService"),
	}
}

// NewLatchkeyRegistration compiles the annotations on LatchkeyServices for
// the build's version. An error lists every wrong annotation.
func NewLatchkeyRegistration(version string) (*latchkey.Registration, error) {
	return latchkey.NewRegistration(LatchkeyDomain, version, LatchkeyServices())
}

// mayRead reports, for each kind, whether the request's caller may read it.
func (s *Service) mayRead(ctx context.Context, kinds ...string) ([]bool, error) {
	checks := make([]latchkey.Check, len(kinds))
	for i, kind := range kinds {
		checks[i] = latchkey.Check{Kind: kind, Action: latchkeyv1.Action_ACTION_READ}
	}
	return s.latchkey.Allowed(ctx, checks)
}

// metricKind is the kind m measures, which its name starts with.
func metricKind(m metricsv1.Metric) string {
	switch name := m.String(); {
	case strings.HasPrefix(name, "METRIC_SANDBOX_"):
		return sandboxKind
	case strings.HasPrefix(name, "METRIC_HOST_"):
		return hostKind
	default:
		return invocationKind
	}
}

// requireMetricsRead refuses a query unless the caller may read each kind its
// metrics measure. The annotation asks only for a signed-in caller.
func (s *Service) requireMetricsRead(ctx context.Context, metrics []metricsv1.Metric) error {
	var kinds []string
	for _, m := range metrics {
		if kind := metricKind(m); !slices.Contains(kinds, kind) {
			kinds = append(kinds, kind)
		}
	}
	allowed, err := s.mayRead(ctx, kinds...)
	if err != nil {
		return err
	}
	for i, ok := range allowed {
		if !ok {
			return connect.NewError(connect.CodePermissionDenied, fmt.Errorf("these metrics need read on %s", kinds[i]))
		}
	}
	return nil
}

// eventReader is the kind a caller must read to see events of kind.
func eventReader(kind functionsv1.EventKind) string {
	switch kind {
	case functionsv1.EventKind_EVENT_KIND_INVOCATION:
		return invocationKind
	case functionsv1.EventKind_EVENT_KIND_FUNCTION_CREATED,
		functionsv1.EventKind_EVENT_KIND_FUNCTION_UPDATED,
		functionsv1.EventKind_EVENT_KIND_FUNCTION_DELETED,
		functionsv1.EventKind_EVENT_KIND_VERSION_READY,
		functionsv1.EventKind_EVENT_KIND_VERSION_FAILED,
		functionsv1.EventKind_EVENT_KIND_INSTANCE_STARTED,
		functionsv1.EventKind_EVENT_KIND_INSTANCE_RELEASED:
		return functionKind
	case functionsv1.EventKind_EVENT_KIND_SANDBOX_STARTED,
		functionsv1.EventKind_EVENT_KIND_SANDBOX_STOPPED,
		functionsv1.EventKind_EVENT_KIND_SANDBOX_FAILED,
		functionsv1.EventKind_EVENT_KIND_SANDBOX_LOST,
		functionsv1.EventKind_EVENT_KIND_SANDBOX_DELETED,
		functionsv1.EventKind_EVENT_KIND_SANDBOX_BACKED_UP:
		return sandboxKind
	default:
		return hostKind
	}
}

// readableEvents narrows the event kinds a request asked for, where none
// means all, to those the caller may read. ok is false when that leaves
// none, which the store would take for all. The annotation already checked
// functions and invocations.
func (s *Service) readableEvents(ctx context.Context, asked []functionsv1.EventKind) (kinds []functionsv1.EventKind, ok bool, err error) {
	allowed, err := s.mayRead(ctx, sandboxKind, hostKind)
	if err != nil {
		return nil, false, err
	}
	sandboxes, hosts := allowed[0], allowed[1]
	if sandboxes && hosts {
		return asked, true, nil
	}
	if len(asked) == 0 {
		for _, n := range slices.Sorted(maps.Keys(functionsv1.EventKind_name)) {
			asked = append(asked, functionsv1.EventKind(n))
		}
	}
	for _, kind := range asked {
		if reader := eventReader(kind); (reader == sandboxKind && !sandboxes) || (reader == hostKind && !hosts) {
			continue
		}
		kinds = append(kinds, kind)
	}
	return kinds, len(kinds) > 0, nil
}

// readableReferences drops the functions and sandboxes behind a host's
// images that the caller may not read.
func (s *Service) readableReferences(ctx context.Context, rows []*sqlcgen.ListImageReferencesRow) ([]*sqlcgen.ListImageReferencesRow, error) {
	if len(rows) == 0 {
		return nil, nil
	}
	allowed, err := s.mayRead(ctx, functionKind, sandboxKind)
	if err != nil {
		return nil, err
	}
	functions, sandboxes := allowed[0], allowed[1]
	return slices.DeleteFunc(rows, func(row *sqlcgen.ListImageReferencesRow) bool {
		if row.IsSandbox {
			return !sandboxes
		}
		return !functions
	}), nil
}

// errNoAccess closes a terminal whose caller may not use the sandbox.
var errNoAccess = connect.NewError(connect.CodePermissionDenied, errors.New("you don't have access to this sandbox, ask an admin for access"))

// watchAccess asks allowed again every interval, as Latchkey does for an open
// stream, and returns why access ended: a deny, or two failures in a row.
// It returns nil once ctx ends.
func watchAccess(ctx context.Context, every time.Duration, allowed func(context.Context) (bool, error)) error {
	ticker := time.NewTicker(every)
	defer ticker.Stop()
	failed := false
	for {
		select {
		case <-ctx.Done():
			return nil
		case <-ticker.C:
		}
		ok, err := allowed(ctx)
		switch {
		case ctx.Err() != nil:
			return nil
		case err == nil && !ok:
			return errNoAccess
		case err != nil && failed:
			return err
		}
		failed = err != nil
	}
}
