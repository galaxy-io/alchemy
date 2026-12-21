// Command server is the Galaxy Functions API: it owns Postgres, validates
// contracts, records invocations and reaches hosts over the bus. It needs
// neither KVM nor Docker.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"
	"time"

	"connectrpc.com/connect"
	"gocloud.dev/blob"

	"github.com/galaxy-io/modules/identity/auth/v1/authv1connect"
	"github.com/galaxy-io/modules/secret"

	"github.com/galaxy-io/alchemy/api/functions/v1/functionsv1connect"
	"github.com/galaxy-io/alchemy/api/metrics/v1/metricsv1connect"
	"github.com/galaxy-io/alchemy/api/sandboxes/v1/sandboxesv1connect"
	"github.com/galaxy-io/alchemy/cmd/internal/bus"
	"github.com/galaxy-io/alchemy/cmd/internal/identity"
	"github.com/galaxy-io/alchemy/cmd/internal/logger"
	"github.com/galaxy-io/alchemy/cmd/internal/otel"
	"github.com/galaxy-io/alchemy/cmd/internal/secrets"
	"github.com/galaxy-io/alchemy/datastore/postgres"
	limits "github.com/galaxy-io/alchemy/internal/bus"
	"github.com/galaxy-io/alchemy/internal/logs"
	"github.com/galaxy-io/alchemy/internal/server"
	"github.com/galaxy-io/alchemy/internal/version"
	"github.com/galaxy-io/alchemy/ui"
)

func main() {
	log, err := logger.New(os.Stdout)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(2)
	}
	migrateOnly := flag.Bool("migrate", false, "run datastore migrations and exit")
	flag.Parse()
	if *migrateOnly {
		err = migrate()
	} else {
		err = run(log)
	}
	if err != nil {
		log.Error("server", "err", err)
		os.Exit(1)
	}
}

func migrate() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	store, err := postgres.Open(ctx, persistenceDSN())
	if err != nil {
		return err
	}
	defer store.Close()
	return store.Migrate(ctx)
}

func run(log *slog.Logger) error { //nolint:funlen // reads every server setting in one place before wiring
	cfg := server.DefaultConfig()

	addr := envOr("ADDR", ":8780")
	// Only the cluster reaches this one: KEDA reads /scaling there. It
	// defaults to ADDR's host, so a loopback ADDR keeps it local.
	addrHost, _, _ := net.SplitHostPort(addr)
	internalAddr := envOr("INTERNAL_ADDR", net.JoinHostPort(addrHost, "8781"))
	dsn := persistenceDSN()
	// Empty keeps function logs on NATS only.
	logsBucket := os.Getenv("LOGS_BUCKET")
	// Empty means functions are built from images only.
	artifactsBucket := os.Getenv("ARTIFACTS_BUCKET")
	if err := configure(&cfg); err != nil {
		return err
	}
	productURLs, err := ui.ProductURLsFromEnv(os.Getenv)
	if err != nil {
		return err
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	store, err := postgres.Open(ctx, dsn)
	if err != nil {
		return err
	}
	defer store.Close()

	b, natsURL, err := bus.FromEnv("server")
	if err != nil {
		return err
	}
	defer b.Close()

	bucket, err := logs.OpenBucket(ctx, logsBucket)
	if err != nil {
		return fmt.Errorf("function logs bucket: %w", err)
	}
	if bucket == nil {
		log.Warn("no function logs bucket: logs are kept on NATS only, for its retention")
	} else {
		defer func() { _ = bucket.Close() }()
	}

	var artifacts *blob.Bucket
	if artifactsBucket == "" {
		log.Warn("no artifacts bucket: functions are built from images only")
	} else {
		if artifacts, err = blob.OpenBucket(ctx, artifactsBucket); err != nil {
			return fmt.Errorf("artifacts bucket: %w", err)
		}
		defer func() { _ = artifacts.Close() }()
	}

	provider, closeSecrets, err := secretProvider(ctx, store, log)
	if err != nil {
		return err
	}
	defer closeSecrets()

	// A nil authenticator leaves the API unauthenticated, in the default
	// tenant, and the UI renders without a session.
	auth, err := identity.FromEnv(ctx)
	if err != nil {
		return err
	}
	if closer, ok := auth.(io.Closer); ok {
		defer func() { _ = closer.Close() }()
	}

	metrics, flushMetrics, err := otel.FromEnv(ctx, log)
	if err != nil {
		return err
	}
	defer flushMetrics()

	svc, err := server.New(ctx, cfg, store, b, bucket, artifacts, provider, metrics, log)
	if err != nil {
		return err
	}
	defer svc.Close()

	// Unencrypted HTTP/2 lets gRPC clients connect without TLS.
	protocols := new(http.Protocols)
	protocols.SetHTTP1(true)
	protocols.SetUnencryptedHTTP2(true)
	srv := &http.Server{
		Addr:              addr,
		Handler:           securityHeaders(routes(svc, server.AuthHandler(auth), server.NewAuthInterceptor(auth, store), ui.Config{ProductURLs: productURLs})),
		Protocols:         protocols,
		ReadHeaderTimeout: readHeaderTimeout,
	}
	internalSrv := &http.Server{Addr: internalAddr, Handler: securityHeaders(internalRoutes(svc)), ReadHeaderTimeout: readHeaderTimeout}

	serveErr := make(chan error, 2)
	go func() { serveErr <- srv.ListenAndServe() }()
	go func() { serveErr <- internalSrv.ListenAndServe() }()
	log.Info("server listening", "addr", addr, "internal_addr", internalAddr, "nats", natsURL)

	select {
	case err := <-serveErr:
		return err
	case <-ctx.Done():
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	_ = internalSrv.Shutdown(shutdownCtx)
	if err := srv.Shutdown(shutdownCtx); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

// routes serves the API, Invoke and GetInvocation over plain HTTP, and sandbox terminals over
// WebSockets, behind one interceptor that authenticates them all, and the UI rendered with uiConfig.
func routes(svc *server.Service, auth authv1connect.AuthServiceHandler, interceptor *server.AuthInterceptor, uiConfig ui.Config) *http.ServeMux {
	// The read limit applies before the interceptors run, gzip included.
	opts := []connect.HandlerOption{
		connect.WithInterceptors(interceptor, server.ErrorInterceptor{}),
		connect.WithReadMaxBytes(limits.MaxRequestBytes),
	}
	mux := http.NewServeMux()
	mux.Handle(functionsv1connect.NewFunctionsServiceHandler(svc, opts...))
	mux.Handle(metricsv1connect.NewMetricsServiceHandler(svc.NewMetricsService(), opts...))
	sandboxes := svc.NewSandboxesService()
	mux.Handle(sandboxesv1connect.NewSandboxesServiceHandler(sandboxes, opts...))
	mux.Handle(authv1connect.NewAuthServiceHandler(auth, opts...))
	mux.Handle("POST /functions/{function}/invoke", interceptor.Handler(functionsv1connect.FunctionsServiceInvokeProcedure, http.HandlerFunc(svc.InvokeHTTP)))
	mux.Handle("GET /invocations/{id}", interceptor.Handler(functionsv1connect.FunctionsServiceGetInvocationProcedure, http.HandlerFunc(svc.GetInvocationHTTP)))
	mux.Handle("GET /sandboxes/{id}/shell", interceptor.Handler(sandboxesv1connect.SandboxesServiceOpenShellProcedure, http.HandlerFunc(sandboxes.ShellSocket)))
	mux.Handle("/version", version.Handler())
	// Load balancers check this on the public port.
	mux.HandleFunc("GET /healthz", healthz)
	mux.Handle("/", ui.Handler(uiConfig))
	return mux
}

const readHeaderTimeout = 10 * time.Second

func healthz(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) }

// internalRoutes serves what only the cluster reads, on INTERNAL_ADDR.
func internalRoutes(svc *server.Service) *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", healthz)
	// KEDA scales hosts on this (charts/alchemy, host.autoscaling).
	mux.HandleFunc("GET /scaling", func(w http.ResponseWriter, r *http.Request) {
		scaling, err := svc.Scaling(r.Context())
		if err != nil {
			http.Error(w, err.Error(), http.StatusServiceUnavailable)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(scaling)
	})
	return mux
}

// securityHeaders keeps browsers from sniffing types, leaking URLs to other
// sites and framing the UI from another origin.
func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "strict-origin-when-cross-origin")
		h.Set("X-Frame-Options", "SAMEORIGIN")
		h.Set("Content-Security-Policy", "frame-ancestors 'self'")
		next.ServeHTTP(w, r)
	})
}

// secretProvider is where tenant secrets are kept, or nil with a warning
// when the server has no key for them. close releases a provider's client,
// such as GCP's connection.
func secretProvider(ctx context.Context, store *postgres.Store, log *slog.Logger) (secret.Secrets, func(), error) {
	provider, err := secrets.FromEnv(ctx, store.Secrets(), server.SecretScope)
	if err != nil {
		return nil, nil, err
	}
	if provider == nil {
		log.Warn("no secret provider: ENCRYPTION_KEY is unset, so the secrets API is off")
	}
	closer, ok := provider.(io.Closer)
	if !ok {
		return provider, func() {}, nil
	}
	return provider, func() { _ = closer.Close() }, nil
}

func persistenceDSN() string {
	return envOr("PERSISTENCE_DSN", "postgresql://alchemy:alchemy@localhost:5435/alchemy?sslmode=disable")
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

// configure sets cfg from the environment.
func configure(cfg *server.Config) error {
	if s := os.Getenv("LOGS_RETENTION"); s != "" {
		d, err := time.ParseDuration(s)
		if err != nil {
			return fmt.Errorf("LOGS_RETENTION: %w", err)
		}
		cfg.LogRetention = d
	}
	if s := os.Getenv("LOGS_MAX_BYTES"); s != "" {
		n, err := strconv.ParseInt(s, 10, 64)
		if err != nil {
			return fmt.Errorf("LOGS_MAX_BYTES: %w", err)
		}
		cfg.LogMaxBytes = n
	}
	hostname, _ := os.Hostname()
	cfg.Name = envOr("SERVER_NAME", hostname)
	cfg.RuntimeImagePrefix = strings.TrimSuffix(envOr("RUNTIME_IMAGE_PREFIX", cfg.RuntimeImagePrefix), "/")
	cfg.RuntimeIconBaseURL = strings.TrimSuffix(envOr("RUNTIME_ICON_BASE_URL", cfg.RuntimeIconBaseURL), "/")
	if s := os.Getenv("IDEMPOTENCY_WINDOW"); s != "" {
		d, err := time.ParseDuration(s)
		if err != nil {
			return fmt.Errorf("IDEMPOTENCY_WINDOW: %w", err)
		}
		cfg.IdempotencyWindow = d
	}
	if s := os.Getenv("INVOCATION_STREAM_RETENTION"); s != "" {
		d, err := time.ParseDuration(s)
		if err != nil {
			return fmt.Errorf("INVOCATION_STREAM_RETENTION: %w", err)
		}
		cfg.InvocationRetention = d
	}
	if s := os.Getenv("INVOCATION_STREAM_REPLICAS"); s != "" {
		n, err := strconv.Atoi(s)
		if err != nil {
			return fmt.Errorf("INVOCATION_STREAM_REPLICAS: %w", err)
		}
		cfg.InvocationReplicas = n
	}
	for _, d := range []struct {
		key string
		v   *time.Duration
	}{
		{"INVOKE_DEADLINE", &cfg.InvokeDeadline},
		{"INVOKE_MAX_DEADLINE", &cfg.InvokeMaxDeadline},
		{"ASYNC_MAX_AGE", &cfg.AsyncMaxAge},
		{"RETRY_BACKOFF", &cfg.RetryBackoff},
		{"RETRY_BACKOFF_MAX", &cfg.RetryBackoffMax},
		{"SANDBOX_IDLE_TIMEOUT", &cfg.SandboxIdleTimeout},
		{"HOST_WAIT", &cfg.HostWait},
	} {
		if s := os.Getenv(d.key); s != "" {
			v, err := time.ParseDuration(s)
			if err != nil {
				return fmt.Errorf("%s: %w", d.key, err)
			}
			*d.v = v
		}
	}
	if s := os.Getenv("MAX_FUNCTION_CONCURRENCY"); s != "" {
		n, err := strconv.ParseInt(s, 10, 32)
		if err != nil {
			return fmt.Errorf("MAX_FUNCTION_CONCURRENCY: %w", err)
		}
		cfg.MaxConcurrency = int32(n)
	}
	if s := os.Getenv("MAX_SANDBOX_DISK_MIB"); s != "" {
		n, err := strconv.ParseUint(s, 10, 32)
		if err != nil {
			return fmt.Errorf("MAX_SANDBOX_DISK_MIB: %w", err)
		}
		cfg.MaxSandboxDiskMiB = uint32(n)
	}
	if s := os.Getenv("INVOKE_QUEUE_REPLICAS"); s != "" {
		n, err := strconv.Atoi(s)
		if err != nil {
			return fmt.Errorf("INVOKE_QUEUE_REPLICAS: %w", err)
		}
		cfg.InvokeReplicas = n
	}
	return cfg.Validate()
}
