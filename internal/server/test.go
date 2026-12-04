package server

import (
	"context"
	"errors"
	"fmt"
	"time"

	"connectrpc.com/connect"
	"gocloud.dev/gcerrors"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
	"github.com/galaxy-io/alchemy/datastore/postgres/sqlcgen"
	"github.com/galaxy-io/alchemy/internal/bus"
	"github.com/galaxy-io/alchemy/internal/contract"
	"github.com/galaxy-io/alchemy/internal/sealed"
)

const (
	// testPayloadBytes caps a test's input and output: its reply carries the output and the log in one message.
	testPayloadBytes = bus.InlinePayloadBytes / 2
	// testGrace is how long past the build and the run a server waits for a host's reply.
	testGrace = 30 * time.Second
	// testDropTimeout bounds deleting a test's layers once it ends.
	testDropTimeout = 10 * time.Second
)

// TestFunction builds a spec and runs one input through it on a host. Nothing is created or recorded.
func (s *Service) TestFunction(ctx context.Context, req *connect.Request[functionsv1.TestFunctionRequest]) (*connect.Response[functionsv1.TestFunctionResponse], error) {
	tenant, err := tenantFromContext(ctx)
	if err != nil {
		return nil, err
	}
	functionID := req.Msg.GetFunctionId()
	timeoutMs, size, net := req.Msg.GetTimeoutMs(), req.Msg.GetResources(), req.Msg.GetNetwork()
	if functionID != "" {
		fn, err := s.store.GetFunction(ctx, sqlcgen.GetFunctionParams{TenantID: tenant, ID: functionID})
		if err != nil {
			return nil, notFound(err, "function %q not found", functionID)
		}
		// A new version runs as its function does.
		timeoutMs, size, net = fn.TimeoutMs, functionResources(fn), functionsv1.Network(fn.Network)
	}
	timeout, err := s.validTimeout(timeoutMs)
	if err != nil {
		return nil, err
	}
	resources, err := s.validResources(size)
	if err != nil {
		return nil, err
	}
	network, err := validNetwork(net)
	if err != nil {
		return nil, err
	}
	// A test's layers are its own, so dropping them takes nothing from a version.
	id := newID()
	sourceKey, compiledKey := testLayerKey(tenant, id, "source"), testLayerKey(tenant, id, "compiled")
	defer s.dropTestLayers(ctx, sourceKey, compiledKey)
	var probe contract.Probe
	spec, err := s.prepare(ctx, functionID, req.Msg.GetSpec(), sourceKey, func(c *functionsv1.Contract) (err error) {
		probe, err = contract.CompileProbe(c)
		return err
	})
	if err != nil {
		return nil, err
	}
	env, err := s.testSecrets(ctx, tenant, spec, req.Msg.GetSecretValues())
	if err != nil {
		return nil, err
	}
	// The host gets the values sealed, so the artifact names no secrets to fetch.
	spec.Secrets = nil

	if len(req.Msg.GetInput()) > testPayloadBytes {
		return nil, connect.NewError(connect.CodeInvalidArgument, fmt.Errorf("input is %d bytes; a test takes at most %d", len(req.Msg.GetInput()), testPayloadBytes))
	}
	input, violations, err := probe.EncodeInput(req.Msg.GetInput())
	if err != nil {
		return nil, connect.NewError(connect.CodeInternal, fmt.Errorf("encode input: %w", err))
	}
	if len(violations) > 0 {
		return nil, inputViolation(violations)
	}

	resp := &functionsv1.TestFunctionResponse{}
	// A compile is waited out even when the caller leaves, so its layer is there to drop.
	layers, compileLog, err := s.versionLayers(context.WithoutCancel(ctx), tenant, spec, compiledKey)
	if err == nil {
		err = ctx.Err()
	}
	if err != nil {
		if platform := testPlatformError(ctx, err); platform != nil {
			return nil, platform
		}
		resp.Result = &functionsv1.TestFunctionResponse_BuildError{BuildError: err.Error()}
		resp.BuildLog = compileLog
		return connect.NewResponse(resp), nil
	}
	ran, err := s.requestTest(ctx, &hostv1.TestRequest{
		Id:             id,
		Build:          &hostv1.BuildRequest{TenantId: tenant, Spec: spec, Layers: layers, Resources: resources, Network: network},
		Input:          input.Wire,
		TimeoutMs:      timeout,
		MaxOutputBytes: testPayloadBytes,
	}, env)
	if err != nil {
		if platform := testPlatformError(ctx, err); platform != nil {
			return nil, platform
		}
		return nil, connect.NewError(connect.CodeUnavailable, err)
	}
	resp.BuildLog = compileLog + ran.GetBuildLog()
	resp.Log = ran.GetLog()
	resp.RunUs = ran.GetRunUs()
	if err := testResult(resp, ran, probe, input); err != nil {
		return nil, err
	}
	return connect.NewResponse(resp), nil
}

// testResult puts what a host's test came to on resp, reading the contract's output side from an output.
func testResult(resp *functionsv1.TestFunctionResponse, ran *hostv1.TestResponse, probe contract.Probe, input *contract.Input) error {
	switch result := ran.GetResult().(type) {
	case *hostv1.TestResponse_BuildError:
		resp.Result = &functionsv1.TestFunctionResponse_BuildError{BuildError: result.BuildError.GetMessage()}
	case *hostv1.TestResponse_FunctionError:
		resp.Result = &functionsv1.TestFunctionResponse_FunctionError{FunctionError: result.FunctionError}
	case *hostv1.TestResponse_Output:
		detected, violations, err := probe.Detect(input, result.Output)
		switch {
		case err != nil:
			return connect.NewError(connect.CodeInternal, fmt.Errorf("read output: %w", err))
		case len(violations) > 0:
			resp.Result = &functionsv1.TestFunctionResponse_FunctionError{FunctionError: &functionsv1.FunctionError{
				Kind:       functionsv1.FunctionErrorKind_FUNCTION_ERROR_KIND_OUTPUT_INVALID,
				Message:    "output cannot be read as the contract's kind",
				Violations: violations,
			}}
		default:
			resp.Result = &functionsv1.TestFunctionResponse_Output{Output: result.Output}
			resp.Contract = detected
		}
	default:
		return connect.NewError(connect.CodeUnavailable, errors.New(ran.GetError().GetMessage()))
	}
	return nil
}

// testSecrets is the environment a test's secrets give it: the function's named ones and the request's values.
func (s *Service) testSecrets(ctx context.Context, tenant string, spec *functionsv1.FunctionSpec, values map[string]string) (map[string]string, error) {
	env := make(map[string]string, len(spec.GetSecrets())+len(values))
	for variable, name := range spec.GetSecrets() {
		sec, err := s.secrets.Read(ctx, SecretScope.Ref(tenant, name))
		if err != nil {
			return nil, connect.NewError(connect.CodeUnavailable, fmt.Errorf("spec.secrets[%s]: %w", variable, err))
		}
		env[variable] = string(sec.Value)
	}
	for variable, value := range values {
		if !envName.MatchString(variable) {
			return nil, connect.NewError(connect.CodeInvalidArgument, fmt.Errorf("secret_values: %q is not an environment variable name", variable))
		}
		if value == "" {
			return nil, connect.NewError(connect.CodeInvalidArgument, fmt.Errorf("secret_values[%s]: value is required", variable))
		}
		env[variable] = value
	}
	return env, nil
}

// sealTestEnv encrypts env to live host name, bound to the test's build and a fresh nonce.
func (s *Service) sealTestEnv(name string, build *hostv1.BuildRequest, env map[string]string) (sealedEnv, nonce []byte, err error) {
	key, live := s.hostSecretsKey(name)
	if !live {
		return nil, nil, fmt.Errorf("host %q is not live", name)
	}
	if nonce, err = sealed.NewNonce(); err != nil {
		return nil, nil, err
	}
	bind := sealed.Binding{
		Host:       name,
		TenantID:   build.GetTenantId(),
		FunctionID: build.GetFunctionId(),
		Version:    build.GetVersion(),
		Nonce:      nonce,
	}
	if sealedEnv, err = key.Seal(bind, env); err != nil {
		return nil, nil, fmt.Errorf("host %q: %w", name, err)
	}
	return sealedEnv, nonce, nil
}

// requestTest runs req on the least busy live host, with env sealed to it, trying the next when one is gone or full.
func (s *Service) requestTest(ctx context.Context, req *hostv1.TestRequest, env map[string]string) (*hostv1.TestResponse, error) {
	ctx, cancel := context.WithTimeout(ctx, s.cfg.BuildTimeout+time.Duration(req.GetTimeoutMs())*time.Millisecond+testGrace)
	defer cancel()
	err := errNoHosts
	for _, name := range s.hostsByLoad() {
		if len(env) > 0 {
			sealedEnv, nonce, serr := s.sealTestEnv(name, req.GetBuild(), env)
			if serr != nil {
				err = serr
				continue
			}
			req.SealedEnv, req.Nonce = sealedEnv, nonce
		}
		resp := &hostv1.TestResponse{}
		rerr := s.bus.Request(ctx, bus.HostTestSubject(name), req, resp)
		switch {
		case errors.Is(rerr, bus.ErrNoResponders):
			continue
		case rerr != nil:
			// The caller left or time ran out, so the host stops the test.
			_ = s.bus.Publish(bus.HostTestCancelSubject(name), &hostv1.TestCancel{Id: req.GetId()})
			return nil, rerr
		}
		switch resp.GetError().GetCode() {
		case "resource_exhausted", "unavailable":
			err = errors.New(resp.GetError().GetMessage())
			continue
		}
		return resp, nil
	}
	return nil, err
}

// testLayerKey is where a test keeps a layer until it ends.
func testLayerKey(tenant, test, name string) string {
	return tenant + "/tests/" + test + "/" + name + ".tar"
}

// dropTestLayers deletes what a test kept in the artifacts bucket, even when its caller has left.
func (s *Service) dropTestLayers(ctx context.Context, keys ...string) {
	if s.artifacts == nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), testDropTimeout)
	defer cancel()
	for _, key := range keys {
		if err := s.artifacts.Delete(ctx, key); err != nil && gcerrors.Code(err) != gcerrors.NotFound {
			s.log.Warn("drop test layer", "key", key, "err", err)
		}
	}
}

// testPlatformError is the RPC error for a test no host could take or that ran out of time, or nil when err is the spec's.
func testPlatformError(ctx context.Context, err error) error {
	switch {
	case errors.Is(err, errNoHosts):
		return connect.NewError(connect.CodeUnavailable, err)
	case ctx.Err() != nil:
		return connect.NewError(connect.CodeOf(ctx.Err()), ctx.Err())
	case errors.Is(err, context.DeadlineExceeded):
		return connect.NewError(connect.CodeDeadlineExceeded, err)
	default:
		return nil
	}
}
