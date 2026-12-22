package server

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"maps"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"

	"connectrpc.com/connect"
	"github.com/coder/websocket"
	"github.com/jackc/pgx/v5"
	"google.golang.org/protobuf/proto"

	"github.com/galaxy-io/latchkey"
	latchkeyv1 "github.com/galaxy-io/latchkey/api/latchkey/v1"
	"github.com/galaxy-io/latchkey/api/latchkey/v1/latchkeyv1connect"
	"github.com/galaxy-io/latchkey/latchkeytest"
	"github.com/galaxy-io/modules/identity"
	access "github.com/galaxy-io/modules/latchkey"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	"github.com/galaxy-io/alchemy/api/functions/v1/functionsv1connect"
	metricsv1 "github.com/galaxy-io/alchemy/api/metrics/v1"
	"github.com/galaxy-io/alchemy/api/metrics/v1/metricsv1connect"
	sandboxesv1 "github.com/galaxy-io/alchemy/api/sandboxes/v1"
	"github.com/galaxy-io/alchemy/api/sandboxes/v1/sandboxesv1connect"
	"github.com/galaxy-io/alchemy/datastore/postgres"
	"github.com/galaxy-io/alchemy/datastore/postgres/sqlcgen"
)

const (
	readAction   = latchkeyv1.Action_ACTION_READ
	updateAction = latchkeyv1.Action_ACTION_UPDATE
	invokeAction = latchkeyv1.Action_ACTION_INVOKE
	useAction    = latchkeyv1.Action_ACTION_USE
)

// TestLatchkeyRegistration fails on any annotation Latchkey cannot enforce,
// such as a new RPC with none, without a Latchkey server.
func TestLatchkeyRegistration(t *testing.T) {
	if _, err := NewLatchkeyRegistration("0.0.0"); err != nil {
		t.Fatal(err)
	}
}

// enforced is a Service checking against real Latchkey. Tenant acme exists
// with Everyone a Viewer, as a new tenant starts.
func enforced(t *testing.T) (*Service, *latchkeytest.Engine, *latchkey.Registration) {
	t.Helper()
	reg, err := NewLatchkeyRegistration("0.0.0")
	if err != nil {
		t.Fatal(err)
	}
	engine := latchkeytest.NewEngine(t, reg)
	ic, err := reg.Interceptor(latchkey.ModeEmbedded, engine, access.Caller)
	if err != nil {
		t.Fatal(err)
	}
	engine.Grant(t, "acme", "service:seed", functionKind, readAction, "")
	return &Service{latchkey: ic}, engine, reg
}

// asService is a service of acme, which has only what the test grants it.
func asService(t *testing.T, name string) context.Context {
	return identity.WithCaller(t.Context(), identity.Caller{Service: name, TenantExternalID: "acme", Tenant: "t-1"})
}

// headerIdentity is the caller X-User or X-Service names, in X-Tenant.
type headerIdentity struct{}

func (headerIdentity) Authenticate(_ context.Context, h http.Header) (identity.Caller, error) {
	c := identity.Caller{UserID: h.Get("X-User"), Service: h.Get("X-Service"), TenantExternalID: h.Get("X-Tenant")}
	if c.UserID == "" && c.Service == "" {
		return identity.Caller{}, errors.New("no caller")
	}
	return c, nil
}

// mounted serves s as Mount does. No store is behind it, so a request that
// is let in must fail on its own input before it needs one.
func mounted(t *testing.T, s *Service) *http.ServeMux {
	t.Helper()
	auth := NewAuthInterceptor(headerIdentity{}, nil)
	for _, tenant := range []string{"acme", "unknown"} {
		auth.tenants.Store(tenant, "t-"+tenant)
		auth.users.Store(userKey{"t-" + tenant, "alice"}, "u-1")
	}
	mux := http.NewServeMux()
	if err := s.Mount(mux, AuthHandler(nil), auth); err != nil {
		t.Fatal(err)
	}
	return mux
}

// request is msg from the caller h names.
func request[T any](h http.Header, msg *T) *connect.Request[T] {
	req := connect.NewRequest(msg)
	maps.Copy(req.Header(), h)
	return req
}

// Every service Mount serves is registered, so none goes unchecked.
func TestMountIsCovered(t *testing.T) {
	s, _, reg := enforced(t)
	latchkeytest.AssertMuxCovered(t, mounted(t, s), reg)
}

// A Viewer reads and nothing more, a grant on one resource reaches only that
// resource, and a caller Latchkey does not know gets nothing.
func TestMountChecksRPCs(t *testing.T) {
	s, engine, _ := enforced(t)
	srv := httptest.NewServer(mounted(t, s))
	t.Cleanup(srv.Close)
	functions := functionsv1connect.NewFunctionsServiceClient(srv.Client(), srv.URL)
	sandboxes := sandboxesv1connect.NewSandboxesServiceClient(srv.Client(), srv.URL)
	engine.Grant(t, "acme", "service:worker", functionKind, updateAction, "f1")

	list := func(h http.Header) error {
		_, err := functions.ListFunctions(t.Context(), request(h, &functionsv1.ListFunctionsRequest{
			Pagination: &functionsv1.PaginationRequest{Cursor: new("not a cursor")},
		}))
		return err
	}
	update := func(id string) func(http.Header) error {
		return func(h http.Header) error {
			_, err := functions.UpdateFunction(t.Context(), request(h, &functionsv1.UpdateFunctionRequest{FunctionId: id}))
			return err
		}
	}
	exec := func(h http.Header) error {
		stream, err := sandboxes.Exec(t.Context(), request(h, &sandboxesv1.ExecRequest{SandboxId: "s1"}))
		if err != nil {
			return err
		}
		defer func() { _ = stream.Close() }()
		stream.Receive()
		return stream.Err()
	}
	caller := func(kind, name, tenant string) http.Header {
		return http.Header{kind: {name}, "X-Tenant": {tenant}}
	}
	alice := caller("X-User", "alice", "acme")
	worker := caller("X-Service", "worker", "acme")
	for name, tc := range map[string]struct {
		call   func(http.Header) error
		caller http.Header
		want   connect.Code
	}{
		"a Viewer lists functions":               {list, alice, connect.CodeInvalidArgument},
		"a Viewer cannot update":                 {update("f1"), alice, connect.CodePermissionDenied},
		"a Viewer cannot exec":                   {exec, alice, connect.CodePermissionDenied},
		"a grant on f1 updates f1":               {update("f1"), worker, connect.CodeInvalidArgument},
		"a grant on f1 does not update f2":       {update("f2"), worker, connect.CodePermissionDenied},
		"a grant to update does not list":        {list, worker, connect.CodePermissionDenied},
		"an unknown service is refused":          {list, caller("X-Service", "stranger", "acme"), connect.CodePermissionDenied},
		"a tenant Latchkey lacks is refused":     {list, caller("X-User", "alice", "unknown"), connect.CodePermissionDenied},
		"no caller is refused before any checks": {list, http.Header{}, connect.CodeUnauthenticated},
	} {
		t.Run(name, func(t *testing.T) {
			if err := tc.call(tc.caller); connect.CodeOf(err) != tc.want {
				t.Fatalf("err %v, want %v", err, tc.want)
			}
		})
	}
}

// The plain HTTP routes ask for what the RPC each stands for does.
func TestMountChecksPlainRoutes(t *testing.T) {
	s, engine, _ := enforced(t)
	mux := mounted(t, s)
	engine.Grant(t, "acme", "service:worker", functionKind, invokeAction, "f1")
	// Read on every kind but invocations, which GetInvocation must not accept.
	for _, kind := range []string{functionKind, sandboxKind, hostKind} {
		engine.Grant(t, "acme", "service:worker", kind, readAction, "")
	}

	const invoke = "POST /functions/f1/invoke?version=bad"
	for name, tc := range map[string]struct {
		route  string
		header http.Header
		want   int
	}{
		"invoke with a grant on it":           {invoke, http.Header{"X-Service": {"worker"}}, http.StatusBadRequest},
		"invoke another function":             {"POST /functions/f2/invoke?version=bad", http.Header{"X-Service": {"worker"}}, http.StatusForbidden},
		"invoke as a Viewer":                  {invoke, http.Header{"X-User": {"alice"}}, http.StatusForbidden},
		"invoke with no caller":               {invoke, nil, http.StatusUnauthorized},
		"shell with no caller":                {"GET /sandboxes/s1/shell", nil, http.StatusUnauthorized},
		"an invocation without read on them":  {"GET /invocations/i1", http.Header{"X-Service": {"worker"}}, http.StatusForbidden},
		"an invocation with no caller at all": {"GET /invocations/i1", nil, http.StatusUnauthorized},
	} {
		t.Run(name, func(t *testing.T) {
			method, path, _ := strings.Cut(tc.route, " ")
			req := httptest.NewRequest(method, path, http.NoBody)
			maps.Copy(req.Header, tc.header)
			req.Header.Set("X-Tenant", "acme")
			rec := httptest.NewRecorder()
			mux.ServeHTTP(rec, req)
			if rec.Code != tc.want {
				body, _ := io.ReadAll(rec.Body)
				t.Fatalf("status %d %s, want %d", rec.Code, body, tc.want)
			}
		})
	}
}

// A browser cannot read why a WebSocket was refused, so a refused shell opens
// and closes with the reason.
func TestMountRefusesShells(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), testShellWait)
	defer cancel()
	s, engine, _ := enforced(t)
	s.log = slog.New(slog.DiscardHandler)
	srv := httptest.NewServer(mounted(t, s))
	t.Cleanup(srv.Close)
	engine.Grant(t, "acme", "service:worker", sandboxKind, useAction, "s1")
	for name, header := range map[string]http.Header{
		"a Viewer":                     {"X-User": {"alice"}, "X-Tenant": {"acme"}},
		"a grant on another sandbox":   {"X-Service": {"worker"}, "X-Tenant": {"acme"}},
		"a tenant Latchkey never knew": {"X-User": {"alice"}, "X-Tenant": {"unknown"}},
	} {
		t.Run(name, func(t *testing.T) {
			conn, _, err := websocket.Dial(ctx, srv.URL+"/sandboxes/s2/shell", &websocket.DialOptions{HTTPHeader: header})
			if err != nil {
				t.Fatal(err)
			}
			defer func() { _ = conn.CloseNow() }()
			_, _, err = conn.Read(ctx)
			if websocket.CloseStatus(err) != websocket.StatusPolicyViolation || !strings.Contains(err.Error(), "ask an admin for access") {
				t.Errorf("closed with %v, want a policy violation that says why", err)
			}
		})
	}
}

// CallCheckService answers the caller's own access from the annotations.
func TestMountAnswersCallChecks(t *testing.T) {
	s, engine, _ := enforced(t)
	srv := httptest.NewServer(mounted(t, s))
	t.Cleanup(srv.Close)
	engine.Grant(t, "acme", "user:alice", functionKind, invokeAction, "f1")
	call := func(id string) *latchkeyv1.Call {
		b, err := proto.Marshal(&functionsv1.InvokeRequest{FunctionId: id})
		if err != nil {
			t.Fatal(err)
		}
		return &latchkeyv1.Call{Procedure: functionsv1connect.FunctionsServiceInvokeProcedure, Request: b}
	}
	req := request(http.Header{"X-User": {"alice"}, "X-Tenant": {"acme"}}, &latchkeyv1.CheckCallsRequest{Calls: []*latchkeyv1.Call{call("f1"), call("f2")}})
	resp, err := latchkeyv1connect.NewCallCheckServiceClient(srv.Client(), srv.URL).CheckCalls(t.Context(), req)
	if err != nil {
		t.Fatal(err)
	}
	if got := resp.Msg.GetAllowed(); !slices.Equal(got, []bool{true, false}) || !resp.Msg.GetEnforced() {
		t.Fatalf("allowed %v, enforced %v, want f1 only and enforced", got, resp.Msg.GetEnforced())
	}
}

// "QueryTimeseries and QueryAggregate need read on the kind their metrics
// measure", and on no other.
func TestMetricsNeedReadOnTheirKind(t *testing.T) {
	s, engine, _ := enforced(t)
	srv := httptest.NewServer(mounted(t, s))
	t.Cleanup(srv.Close)
	client := metricsv1connect.NewMetricsServiceClient(srv.Client(), srv.URL)
	metrics := map[string]metricsv1.Metric{
		invocationKind: metricsv1.Metric_METRIC_INVOCATION_COUNT,
		sandboxKind:    metricsv1.Metric_METRIC_SANDBOX_CPU_USAGE,
		hostKind:       metricsv1.Metric_METRIC_HOST_VCPUS,
	}
	for reads := range metrics {
		engine.Grant(t, "acme", "service:"+reads, reads, readAction, "")
		caller := http.Header{"X-Service": {reads}, "X-Tenant": {"acme"}}
		check := func(want connect.Code, asked ...metricsv1.Metric) {
			t.Helper()
			if _, err := client.QueryTimeseries(t.Context(), request(caller, &metricsv1.QueryTimeseriesRequest{Metrics: asked})); connect.CodeOf(err) != want {
				t.Errorf("QueryTimeseries of %v with read on %s: %v, want %v", asked, reads, err, want)
			}
			if _, err := client.QueryAggregate(t.Context(), request(caller, &metricsv1.QueryAggregateRequest{Metrics: asked})); connect.CodeOf(err) != want {
				t.Errorf("QueryAggregate of %v with read on %s: %v, want %v", asked, reads, err, want)
			}
		}
		for kind, m := range metrics {
			if kind == reads {
				check(connect.CodeInvalidArgument, m) // let in, then refused for having no window
				continue
			}
			check(connect.CodePermissionDenied, m)
			check(connect.CodePermissionDenied, metrics[reads], m)
		}
	}
}

// A new metric must say in its name which kind it measures, or it would be
// checked as an invocation's.
func TestEveryMetricNamesItsKind(t *testing.T) {
	for n, name := range metricsv1.Metric_name {
		if n != 0 && metricKind(metricsv1.Metric(n)) == invocationKind && !strings.HasPrefix(name, "METRIC_INVOCATION_") {
			t.Errorf("%s starts with none of METRIC_INVOCATION_, METRIC_SANDBOX_ and METRIC_HOST_", name)
		}
	}
}

// "Events of a kind the caller may not read are left out."
func TestEventsLeaveOutWhatTheCallerMayNotRead(t *testing.T) {
	s, engine, _ := enforced(t)
	engine.Grant(t, "acme", "service:sandboxes", sandboxKind, readAction, "")
	engine.Grant(t, "acme", "service:hosts", hostKind, readAction, "")
	engine.Grant(t, "acme", "service:both", sandboxKind, readAction, "")
	engine.Grant(t, "acme", "service:both", hostKind, readAction, "")

	const (
		invoked = functionsv1.EventKind_EVENT_KIND_INVOCATION
		stopped = functionsv1.EventKind_EVENT_KIND_SANDBOX_STOPPED
		joined  = functionsv1.EventKind_EVENT_KIND_HOST_JOINED
		cached  = functionsv1.EventKind_EVENT_KIND_IMAGE_CACHED
	)
	// stored is the kinds ListEvents asks the store for as caller.
	stored := func(caller string, asked ...functionsv1.EventKind) []functionsv1.EventKind {
		db := &stubDB{err: errors.New("stop here")}
		s.store = &postgres.Store{Queries: sqlcgen.New(db)}
		_, err := s.ListEvents(asService(t, caller), connect.NewRequest(&functionsv1.ListEventsRequest{Kinds: asked}))
		if connect.CodeOf(err) != connect.CodeInternal {
			t.Fatalf("ListEvents as %s: %v, want the store's error", caller, err)
		}
		var kinds []functionsv1.EventKind
		for _, arg := range db.args {
			if ns, ok := arg.([]int32); ok {
				for _, n := range ns {
					kinds = append(kinds, functionsv1.EventKind(n))
				}
			}
		}
		return kinds
	}
	all := []functionsv1.EventKind{invoked, stopped, joined, cached}
	for caller, want := range map[string][]functionsv1.EventKind{
		"seed":      {invoked},
		"sandboxes": {invoked, stopped},
		"hosts":     {invoked, joined, cached},
		"both":      all,
	} {
		if got := stored(caller, all...); !slices.Equal(got, want) {
			t.Errorf("%s asking for %v: %v, want %v", caller, all, got, want)
		}
		// No kinds asks for every kind, which must be narrowed the same way.
		got := stored(caller)
		if caller == "both" {
			if len(got) != 0 {
				t.Errorf("both asking for all: %v, want no filter", got)
			}
			continue
		}
		for _, kind := range all {
			if slices.Contains(got, kind) != slices.Contains(want, kind) {
				t.Errorf("%s asking for all: %v is in %v: %v", caller, kind, got, slices.Contains(got, kind))
			}
		}
	}

	// Nothing left is an empty page, never the store's "all".
	s.store = nil
	resp, err := s.ListEvents(asService(t, "seed"), connect.NewRequest(&functionsv1.ListEventsRequest{Kinds: []functionsv1.EventKind{stopped, joined}}))
	if err != nil || len(resp.Msg.GetEvents()) != 0 {
		t.Errorf("ListEvents of unreadable kinds: %v, %v, want none", resp, err)
	}
}

// A new event kind must be placed by hand, since a wrong place shows its
// events to a caller who may not read them.
func TestEveryEventKindHasAReader(t *testing.T) {
	for n, name := range functionsv1.EventKind_name {
		want := hostKind
		switch {
		case n == 0:
			continue
		case name == "EVENT_KIND_INVOCATION":
			want = invocationKind
		case strings.HasPrefix(name, "EVENT_KIND_FUNCTION_"), strings.HasPrefix(name, "EVENT_KIND_VERSION_"), strings.HasPrefix(name, "EVENT_KIND_INSTANCE_"):
			want = functionKind
		case strings.HasPrefix(name, "EVENT_KIND_SANDBOX_"):
			want = sandboxKind
		}
		if got := eventReader(functionsv1.EventKind(n)); got != want {
			t.Errorf("%s is read with %s, want %s", name, got, want)
		}
	}
}

// "A host's images name only the functions and sandboxes the caller may read."
func TestHostImagesNameOnlyWhatTheCallerMayRead(t *testing.T) {
	s, engine, _ := enforced(t)
	engine.Grant(t, "acme", "service:sandboxes", sandboxKind, readAction, "")
	engine.Grant(t, "acme", "service:hosts", hostKind, readAction, "")
	for caller, want := range map[string][]string{"seed": {"f-image", ""}, "sandboxes": {"", "s-image"}, "hosts": {"", ""}} {
		s.store = &postgres.Store{Queries: sqlcgen.New(&stubDB{images: []sqlcgen.ListImageReferencesRow{
			{Digest: "d1", Image: "f-image"},
			{Digest: "d2", Image: "s-image", IsSandbox: true},
		}})}
		hosts, err := s.nameImages(asService(t, caller), []*functionsv1.Host{{Images: []*functionsv1.HostImage{{Digest: "d1"}, {Digest: "d2"}}}})
		if err != nil {
			t.Fatal(err)
		}
		var got []string
		for _, img := range hosts[0].GetImages() {
			got = append(got, img.GetImage())
		}
		if !slices.Equal(got, want) {
			t.Errorf("%s sees %q, want %q", caller, got, want)
		}
	}
}

// stubDB answers ListImageReferences with images, or any query with err, and
// keeps the last query's arguments.
type stubDB struct {
	sqlcgen.DBTX
	images []sqlcgen.ListImageReferencesRow
	err    error
	args   []any
}

func (db *stubDB) Query(_ context.Context, _ string, args ...any) (pgx.Rows, error) {
	db.args = args
	return &imageRows{left: db.images}, db.err
}

// imageRows are the rows of ListImageReferences.
type imageRows struct {
	pgx.Rows
	left []sqlcgen.ListImageReferencesRow
}

func (r *imageRows) Next() bool { return len(r.left) > 0 }
func (r *imageRows) Err() error { return nil }
func (r *imageRows) Close()     {}

func (r *imageRows) Scan(dest ...any) error {
	row := r.left[0]
	r.left = r.left[1:]
	*dest[0].(*string), *dest[1].(*string) = row.Digest, row.Image
	*dest[2].(*string), *dest[3].(*string) = row.UsedBy, row.UsedID
	*dest[4].(*bool) = row.IsSandbox
	return nil
}

// An open terminal is checked as often as Latchkey checks an open stream.
func TestTerminalsAreRechecked(t *testing.T) {
	if got := new(Service).NewSandboxesService().recheck; got != latchkey.DefaultRecheckInterval {
		t.Fatalf("recheck every %v, want %v", got, latchkey.DefaultRecheckInterval)
	}
}

// watchAccess ends on a deny or on two failures in a row, as Latchkey ends an
// open stream, and not on one failure.
func TestWatchAccess(t *testing.T) {
	down := connect.NewError(connect.CodeUnavailable, errors.New("down"))
	type answer struct {
		ok  bool
		err error
	}
	for name, tc := range map[string]struct {
		answers []answer
		want    connect.Code
	}{
		"a deny":                    {[]answer{{ok: true}, {}}, connect.CodePermissionDenied},
		"two failures in a row":     {[]answer{{err: down}, {ok: true}, {err: down}, {err: down}}, connect.CodeUnavailable},
		"a deny after a failure":    {[]answer{{err: down}, {}}, connect.CodePermissionDenied},
		"a failure between answers": {[]answer{{ok: true}, {err: down}, {ok: true}}, 0},
	} {
		t.Run(name, func(t *testing.T) {
			ctx, cancel := context.WithCancel(t.Context())
			defer cancel()
			asked := 0
			err := watchAccess(ctx, time.Millisecond, func(context.Context) (bool, error) {
				if asked == len(tc.answers) {
					cancel()
					return true, nil
				}
				a := tc.answers[asked]
				asked++
				return a.ok, a.err
			})
			if tc.want == 0 && err != nil || tc.want != 0 && connect.CodeOf(err) != tc.want {
				t.Fatalf("watchAccess = %v, want %v", err, tc.want)
			}
			if asked != len(tc.answers) {
				t.Errorf("ended after %d of %d answers", asked, len(tc.answers))
			}
		})
	}
}
