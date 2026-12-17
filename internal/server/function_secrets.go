package server

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"maps"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"connectrpc.com/connect"
	"google.golang.org/protobuf/proto"

	"github.com/galaxy-io/modules/identity"
	"github.com/galaxy-io/modules/secret"

	"github.com/galaxy-io/alchemy/datastore/postgres/sqlcgen"
	"github.com/galaxy-io/alchemy/internal/bus"
	"github.com/galaxy-io/alchemy/internal/sealed"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
)

// SecretScope is the namespace alchemy mints secret refs under:
// alchemy/<tenant>/<name>.
var SecretScope = secret.Scope{Prefix: "alchemy/"}

// secretNameSep joins a secret name's function, suffix and variable.
const secretNameSep = "."

// secretSuffixBytes is the randomness in a version's secret names.
const secretSuffixBytes = 16

// versionPage is how many versions dropSecrets reads at a time.
const versionPage = 100

var (
	envName = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*$`)
	// Up to 152 characters: a function ID, the suffix and an 82-character variable.
	secretName = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]{0,151}$`)
)

// checkSecrets validates spec.secrets: every variable is a valid name and
// every secret is one of functionID's and exists in the tenant's provider.
// A new function, with functionID empty, has none yet.
func (s *Service) checkSecrets(ctx context.Context, functionID string, spec *functionsv1.FunctionSpec) error {
	tenant, err := tenantFromContext(ctx)
	if err != nil {
		return err
	}
	invalid := func(format string, args ...any) error {
		return connect.NewError(connect.CodeInvalidArgument, fmt.Errorf(format, args...))
	}
	if len(spec.GetSecrets()) > 0 && s.secrets == nil {
		return connect.NewError(connect.CodeFailedPrecondition, errors.New("the server has no secret provider, so spec.secrets cannot be used"))
	}
	for variable, name := range spec.GetSecrets() {
		if !envName.MatchString(variable) {
			return invalid("spec.secrets: %q is not an environment variable name", variable)
		}
		if !secretName.MatchString(name) {
			return invalid("spec.secrets[%s]: %q is not a secret name", variable, name)
		}
		if !ownsSecret(functionID, name) {
			return connect.NewError(connect.CodePermissionDenied, fmt.Errorf("spec.secrets[%s]: %q is not this function's secret, send its value in secret_values", variable, name))
		}
		if _, err := s.secrets.Read(ctx, SecretScope.Ref(tenant, name)); err != nil {
			if errors.Is(err, secret.ErrNotFound) {
				return connect.NewError(connect.CodeNotFound, fmt.Errorf("spec.secrets[%s]: secret %q not found", variable, name))
			}
			return connect.NewError(connect.CodeUnavailable, fmt.Errorf("spec.secrets[%s]: %w", variable, err))
		}
	}
	return nil
}

// ownsSecret reports whether name is one storeSecretValues made for
// functionID.
func ownsSecret(functionID, name string) bool {
	return functionID != "" && strings.HasPrefix(name, functionID+secretNameSep)
}

// storeSecretValues creates a secret per value and names each in
// spec.secrets. The names are the function, a random suffix shared by this
// version's values, and the variable: every version gets secrets of its
// own, so a new version never changes what an older one reads. The spec is
// the caller's copy. It returns the names it wrote.
func (s *Service) storeSecretValues(ctx context.Context, functionID string, spec *functionsv1.FunctionSpec, values map[string]string) ([]string, error) {
	tenant, err := tenantFromContext(ctx)
	if err != nil {
		return nil, err
	}
	if len(values) == 0 {
		return nil, nil
	}
	if s.secrets == nil {
		return nil, connect.NewError(connect.CodeFailedPrecondition, errors.New("the server has no secret provider, so secret_values cannot be used"))
	}
	raw := make([]byte, secretSuffixBytes)
	if _, err := rand.Read(raw); err != nil {
		return nil, connect.NewError(connect.CodeInternal, err)
	}
	prefix := functionID + secretNameSep + hex.EncodeToString(raw) + secretNameSep
	var written []string
	for _, variable := range slices.Sorted(maps.Keys(values)) {
		if !envName.MatchString(variable) {
			return nil, connect.NewError(connect.CodeInvalidArgument, fmt.Errorf("secret_values: %q is not an environment variable name", variable))
		}
		if values[variable] == "" {
			return nil, connect.NewError(connect.CodeInvalidArgument, fmt.Errorf("secret_values[%s]: value is required", variable))
		}
		name := prefix + variable
		if !secretName.MatchString(name) {
			return nil, connect.NewError(connect.CodeInvalidArgument, fmt.Errorf("secret_values: %q is too long for a secret name", variable))
		}
		if err := s.secrets.Write(ctx, SecretScope.Ref(tenant, name), secret.Secret{Tenant: tenant, Value: []byte(values[variable])}); err != nil {
			return nil, connect.NewError(connect.CodeInternal, err)
		}
		if spec.Secrets == nil {
			spec.Secrets = make(map[string]string)
		}
		spec.Secrets[variable] = name
		written = append(written, name)
	}
	s.invalidateSecrets(tenant, written)
	return written, nil
}

// settleSecrets deletes a new version's secrets unless its function still
// has it, so a delete racing the create never leaves them behind.
func (s *Service) settleSecrets(ctx context.Context, tenant, functionID string, written []string, added bool) {
	if len(written) == 0 {
		return
	}
	if added {
		// Only a function known to be gone loses them, never one the store can't read.
		if _, err := s.store.GetFunction(ctx, sqlcgen.GetFunctionParams{TenantID: tenant, ID: functionID}); !errors.Is(err, pgx.ErrNoRows) {
			return
		}
	}
	s.deleteSecrets(ctx, tenant, functionID, written)
}

// dropSecrets deletes the secrets a deleted function's versions own. It is
// best effort and logs what it cannot delete.
func (s *Service) dropSecrets(ctx context.Context, tenant, functionID string) {
	if s.secrets == nil {
		return
	}
	owned := make(map[string]bool)
	for offset := int32(0); ; offset += versionPage {
		rows, err := s.store.ListFunctionVersions(ctx, sqlcgen.ListFunctionVersionsParams{FunctionID: functionID, RowOffset: offset, RowLimit: versionPage})
		if err != nil {
			s.log.Warn("list deleted function's versions", "function_id", functionID, "err", err)
			return
		}
		for _, row := range rows {
			spec, err := decodeSpec(row.Spec)
			if err != nil {
				s.log.Warn("decode deleted function's spec", "function_id", functionID, "version", row.Version, "err", err)
				continue
			}
			for _, name := range spec.GetSecrets() {
				if ownsSecret(functionID, name) {
					owned[name] = true
				}
			}
		}
		if len(rows) < versionPage {
			break
		}
	}
	s.deleteSecrets(ctx, tenant, functionID, slices.Sorted(maps.Keys(owned)))
}

// deleteSecrets deletes tenant's names, logging what it cannot.
func (s *Service) deleteSecrets(ctx context.Context, tenant, functionID string, names []string) {
	for _, name := range names {
		if err := s.secrets.Delete(ctx, SecretScope.Ref(tenant, name)); err != nil {
			s.log.Warn("delete function's secret", "function_id", functionID, "secret", name, "err", err)
		}
	}
	s.invalidateSecrets(tenant, names)
}

// invalidateSecrets tells every host to drop its cached values for tenant's
// names, so a rotated value takes effect on the next invocation. It is best
// effort; the refresh interval is the backstop.
func (s *Service) invalidateSecrets(tenant string, names []string) {
	if len(names) == 0 {
		return
	}
	msg := &hostv1.SecretsInvalidate{TenantId: tenant, Names: names}
	if err := s.bus.Publish(bus.HostSecretsInvalidateSubject, msg); err != nil {
		s.log.Warn("invalidate secrets", "err", err)
	}
}

// handleSecrets answers a live host's request for a function's secret
// values, sealed to that host's key. Any host may run any function, so any
// live host may ask.
func (s *Service) handleSecrets(ctx context.Context, data []byte) proto.Message {
	req := &hostv1.SecretsRequest{}
	if err := proto.Unmarshal(data, req); err != nil {
		return &hostv1.SecretsResponse{Error: &hostv1.Error{Code: "invalid_argument", Message: err.Error()}}
	}
	if s.secrets == nil {
		return &hostv1.SecretsResponse{Error: &hostv1.Error{Code: "failed_precondition", Message: "the server has no secret provider"}}
	}
	if len(req.GetNonce()) != sealed.NonceSize {
		return &hostv1.SecretsResponse{Error: &hostv1.Error{Code: "invalid_argument", Message: sealed.ErrBadNonce.Error()}}
	}
	key, live := s.hostSecretsKey(req.GetHost())
	if !live {
		return &hostv1.SecretsResponse{Error: &hostv1.Error{Code: "permission_denied", Message: fmt.Sprintf("host %q is not live", req.GetHost())}}
	}
	if key == nil {
		return &hostv1.SecretsResponse{Error: &hostv1.Error{Code: "failed_precondition", Message: fmt.Sprintf("host %q: %v", req.GetHost(), sealed.ErrNoKey)}}
	}
	// A host asks on its function's tenant's behalf: the version lookup
	// below finds the function only in that tenant, and a host gets only the
	// secrets the version it runs names.
	ctx = identity.WithTenant(ctx, req.GetTenantId())
	named, err := s.versionSecrets(ctx, req.GetFunctionId(), req.GetVersion())
	if err != nil {
		return &hostv1.SecretsResponse{Error: &hostv1.Error{Code: "not_found", Message: err.Error()}}
	}
	for _, name := range req.GetNames() {
		if !named[name] {
			return &hostv1.SecretsResponse{Error: &hostv1.Error{Code: "permission_denied", Message: fmt.Sprintf("version %d of function %q does not name secret %q", req.GetVersion(), req.GetFunctionId(), name)}}
		}
	}
	values := make(map[string]string, len(req.GetNames()))
	var failed *hostv1.Error
	for _, name := range req.GetNames() {
		sec, err := s.secrets.Read(ctx, SecretScope.Ref(req.GetTenantId(), name))
		if err != nil {
			failed = &hostv1.Error{Code: "not_found", Message: fmt.Sprintf("secret %q: %v", name, err)}
			break
		}
		values[name] = string(sec.Value)
	}
	var sealedValues []byte
	if len(values) > 0 {
		bind := sealed.Binding{
			Host:       req.GetHost(),
			TenantID:   req.GetTenantId(),
			FunctionID: req.GetFunctionId(),
			Version:    req.GetVersion(),
			Nonce:      req.GetNonce(),
		}
		if sealedValues, err = key.Seal(bind, values); err != nil {
			return &hostv1.SecretsResponse{Error: &hostv1.Error{Code: "internal", Message: err.Error()}}
		}
	}
	return &hostv1.SecretsResponse{Sealed: sealedValues, Error: failed}
}

// hostSecretsKey returns the sealing key live host name last sent, and
// whether the host has heartbeated within HostTTL.
func (s *Service) hostSecretsKey(name string) (key *sealed.PublicKey, live bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	k, ok := s.hosts[name]
	if !ok || time.Since(k.seen) > s.cfg.HostTTL {
		return nil, false
	}
	return k.secretsKey, true
}

// versionSecrets is the set of secret names a version of one of this
// tenant's functions names in spec.secrets.
func (s *Service) versionSecrets(ctx context.Context, functionID string, version int64) (map[string]bool, error) {
	row, err := s.version(ctx, functionID, &version)
	if err != nil {
		return nil, err
	}
	spec, err := decodeSpec(row.Spec)
	if err != nil {
		return nil, err
	}
	named := make(map[string]bool, len(spec.GetSecrets()))
	for _, name := range spec.GetSecrets() {
		named[name] = true
	}
	return named, nil
}
