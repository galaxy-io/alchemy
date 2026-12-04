package host

import (
	"context"
	"errors"
	"fmt"
	"time"

	"google.golang.org/protobuf/proto"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
	"github.com/galaxy-io/alchemy/internal/driver"
	"github.com/galaxy-io/alchemy/internal/sealed"
)

const (
	// testLogBytes is how much of a test's stderr the reply carries.
	testLogBytes = compileLogBytes
	// testedTTL is how long a test's drives wait for the build that follows it.
	testedTTL = 15 * time.Minute
)

// testedArtifact is what a test built and when it last ran.
type testedArtifact struct {
	artifact *driver.Artifact
	at       time.Time
}

// handleTest builds an artifact and runs one input through it. The output is not checked and nothing is recorded.
func (h *Host) handleTest(ctx context.Context, data []byte) proto.Message {
	req := &hostv1.TestRequest{}
	if err := proto.Unmarshal(data, req); err != nil {
		return testError("invalid_argument", err)
	}
	select {
	case h.slots <- struct{}{}:
		defer func() { <-h.slots }()
	default:
		return testError("resource_exhausted", errors.New("host is at capacity"))
	}
	ctx, stop := context.WithCancel(ctx)
	defer stop()
	defer h.stoppable(req.GetId(), stop)()

	build := req.GetBuild()
	var env map[string]string
	if len(req.GetSealedEnv()) > 0 {
		bind := sealed.Binding{
			Host:       h.cfg.Name,
			TenantID:   build.GetTenantId(),
			FunctionID: build.GetFunctionId(),
			Version:    build.GetVersion(),
			Nonce:      req.GetNonce(),
		}
		var err error
		if env, err = h.sealKey.Open(bind, req.GetSealedEnv()); err != nil {
			return testError("unavailable", err)
		}
	}
	layers, err := h.driverLayers(build.GetLayers())
	if err != nil {
		return testBuildError("failed_precondition", err)
	}
	// Held until the function has run, so no eviction drops the drives first.
	h.drives.RLock()
	defer h.drives.RUnlock()
	buildCtx, cancelBuild := context.WithTimeout(ctx, h.cfg.BuildTimeout)
	built, err := h.driver.Build(buildCtx, build.GetSpec(), build.GetResources(), layers)
	cancelBuild()
	if err != nil {
		h.log.Warn("test build failed", "image", build.GetSpec().GetImage(), "err", err)
		return testBuildError("internal", err)
	}
	artifact := toProto(build, built)
	h.rememberTest(fromProto(artifact))

	live, err := h.admit(ctx, artifact)
	if err != nil {
		return testError(admitCode(err), err)
	}
	instance, kind, err := h.driver.Acquire(ctx, fromProto(artifact))
	if err != nil {
		h.untrack(live)
		return testError("unavailable", fmt.Errorf("acquire instance: %w", err))
	}
	live.ready(instance, kind, "")
	defer h.release(live)

	timeout := time.Duration(req.GetTimeoutMs()) * time.Millisecond
	runCtx, cancel := context.WithTimeout(ctx, timeout+supervisorGrace)
	defer cancel()
	logs := &tailBuffer{max: testLogBytes}
	started := time.Now()
	out, err := instance.Invoke(runCtx, &supervisorv1.InvokeRequest{
		Input:      req.GetInput(),
		TimeoutMs:  timeout.Milliseconds(),
		HostTimeMs: started.UnixMilli(),
		Env:        env,
	}, logs)
	resp := &hostv1.TestResponse{Log: logs.String(), RunUs: cmpNonZero(out.GetRunUs(), time.Since(started).Microseconds())}
	switch {
	case err == nil && out.GetFailure() != nil:
		resp.Result = &hostv1.TestResponse_FunctionError{FunctionError: functionError(out.GetFailure())}
	case err == nil && req.GetMaxOutputBytes() > 0 && int64(len(out.GetOutput())) > req.GetMaxOutputBytes():
		resp.Result = &hostv1.TestResponse_FunctionError{FunctionError: &functionsv1.FunctionError{
			Kind:    functionsv1.FunctionErrorKind_FUNCTION_ERROR_KIND_OUTPUT_INVALID,
			Message: fmt.Sprintf("output is %d bytes; the limit is %d", len(out.GetOutput()), req.GetMaxOutputBytes()),
		}}
	case err == nil:
		resp.Result = &hostv1.TestResponse_Output{Output: out.GetOutput()}
	case errors.Is(runCtx.Err(), context.DeadlineExceeded):
		resp.Result = &hostv1.TestResponse_FunctionError{FunctionError: &functionsv1.FunctionError{
			Kind:    functionsv1.FunctionErrorKind_FUNCTION_ERROR_KIND_TIMEOUT,
			Message: fmt.Sprintf("function exceeded its %dms timeout and the instance stopped responding", timeout.Milliseconds()),
		}}
	default:
		h.log.Warn("test instance", "instance_id", instance.ID(), "err", err)
		resp.Result = &hostv1.TestResponse_Error{Error: &hostv1.Error{Code: "aborted", Message: fmt.Sprintf("invoke instance: %v", err)}}
	}
	return resp
}

// stoppable lets a TestCancel that names id stop a running test, until the returned func is called.
func (h *Host) stoppable(id string, stop context.CancelFunc) func() {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.testStops[id] = stop
	return func() {
		h.mu.Lock()
		defer h.mu.Unlock()
		delete(h.testStops, id)
	}
}

// handleTestCancel stops the test a server no longer waits for. Its instance is torn down as the test returns.
func (h *Host) handleTestCancel(_ context.Context, data []byte) proto.Message {
	msg := &hostv1.TestCancel{}
	if err := proto.Unmarshal(data, msg); err != nil {
		h.log.Warn("cancel test", "err", err)
		return nil
	}
	h.mu.Lock()
	stop := h.testStops[msg.GetId()]
	h.mu.Unlock()
	if stop != nil {
		stop()
	}
	return nil
}

// rememberTest notes that a test built a, so its drives are dropped once it goes idle.
func (h *Host) rememberTest(a *driver.Artifact) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.tests[a.ID] = testedArtifact{artifact: a, at: time.Now()}
}

// forgetTests drops the drives of tests idle for testedTTL, unless a served artifact or a newer test runs on them.
func (h *Host) forgetTests(now time.Time) {
	if !h.drives.TryLock() {
		return
	}
	defer h.drives.Unlock()
	cutoff := now.Add(-testedTTL)
	h.mu.Lock()
	var idle []*driver.Artifact
	for id, t := range h.tests {
		if t.at.Before(cutoff) {
			idle = append(idle, t.artifact)
			delete(h.tests, id)
		}
	}
	keep := make([]*driver.Artifact, 0, len(h.artifacts)+len(h.tests))
	for _, a := range h.artifacts {
		keep = append(keep, fromProto(a))
	}
	for _, t := range h.tests {
		keep = append(keep, t.artifact)
	}
	h.mu.Unlock()
	for _, a := range idle {
		if err := h.driver.Forget(h.background, a, keep); err != nil {
			h.log.Warn("forget test", "artifact_id", a.ID, "err", err)
		}
	}
}

func testError(code string, err error) *hostv1.TestResponse {
	return &hostv1.TestResponse{Result: &hostv1.TestResponse_Error{Error: &hostv1.Error{Code: code, Message: err.Error()}}}
}

func testBuildError(code string, err error) *hostv1.TestResponse {
	return &hostv1.TestResponse{Result: &hostv1.TestResponse_BuildError{BuildError: &hostv1.Error{Code: code, Message: err.Error()}}, BuildLog: err.Error()}
}
