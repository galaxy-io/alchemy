// Package bus is the NATS transport between the server and the hosts. It
// owns the subject layout documented in host/v1/host.proto and the
// protobuf-over-NATS conventions: one message per payload, request/reply
// with a deadline, scatter/gather with a window.
package bus

import (
	"context"
	"errors"
	"fmt"
	neturl "net/url"
	"strings"
	"time"

	"github.com/nats-io/nats.go"
	"google.golang.org/protobuf/proto"
)

// Limits the server and hosts share.
const (
	// DefaultMaxConcurrency caps a function's max_concurrency: Lease tries
	// each seat in turn.
	DefaultMaxConcurrency = 1000
	// DefaultMaxPayloadBytes caps an invocation's input and output.
	DefaultMaxPayloadBytes = 64 << 20
	// MaxRequestBytes caps a request carrying a payload: Connect JSON sends
	// it in base64, 4 bytes per 3, plus room for the rest of the message.
	MaxRequestBytes = (DefaultMaxPayloadBytes+2)/3*4 + 1<<20
)

// Subjects. Hosts subscribe; the server publishes and requests.
const (
	DescribeSubject  = "host.describe"
	InstancesSubject = "host.instances"
	// ServerInvocationsSubject is where every server answers with the
	// invocations it holds.
	ServerInvocationsSubject = "server.invocations"
	// ServerSecretsSubject is where hosts ask any server for the values of
	// a function's secrets.
	ServerSecretsSubject = "server.secrets"
	// HostSecretsInvalidateSubject is where a server tells every host to drop
	// cached values for rotated secrets. It fans out, so no queue group.
	HostSecretsInvalidateSubject = "host.secrets.invalidate"
)

// token makes name one subject token: node names can hold dots.
func token(name string) string { return strings.ReplaceAll(name, ".", "_") }

// HostBuildSubject is where host name takes builds.
func HostBuildSubject(name string) string { return "host." + token(name) + ".build" }

// HostCompileSubject is where host name takes compiles.
func HostCompileSubject(name string) string { return "host." + token(name) + ".compile" }

// SandboxHostGrace is how long a host may go unheard before a server lets its
// sandboxes start elsewhere. A host stops them itself before that long off the bus.
const SandboxHostGrace = 2 * time.Minute

// HostSandboxStartSubject is where host name takes sandboxes to boot.
func HostSandboxStartSubject(name string) string { return "host." + token(name) + ".sandbox.start" }

// HostSandboxStopSubject is where host name takes sandboxes to stop.
func HostSandboxStopSubject(name string) string { return "host." + token(name) + ".sandbox.stop" }

// HostSandboxRemoveSubject is where host name takes sandboxes to delete.
func HostSandboxRemoveSubject(name string) string { return "host." + token(name) + ".sandbox.remove" }

// HostEventsSubject is where hosts publish what happened on them.
const HostEventsSubject = "events.host"

// LayerDigestMetadata names the blob metadata a compiled layer carries its
// sha256 under, so a server that finds the layer already compiled can name
// it without reading it.
const LayerDigestMetadata = "sha256"

// HeartbeatSubject is where host name announces itself.
func HeartbeatSubject(name string) string { return "host." + token(name) + ".heartbeat" }

// HeartbeatWildcard matches every host's heartbeat.
const HeartbeatWildcard = "host.*.heartbeat"

// ServerStateSubject is where hosts report progress on server name's
// invocations.
func ServerStateSubject(name string) string { return "server." + token(name) + ".state" }

// ServerHeartbeatSubject is where server name announces itself.
func ServerHeartbeatSubject(name string) string { return "server." + token(name) + ".heartbeat" }

// ServerHeartbeatWildcard matches every server's heartbeat.
const ServerHeartbeatWildcard = "server.*.heartbeat"

// InvocationSubject carries a function's invocations each time a server
// sees one change, for live streams on every server.
func InvocationSubject(functionID string) string { return "invocation." + functionID }

// InvocationWildcard matches every function's invocations.
const InvocationWildcard = "invocation.*"

// ErrNoResponders is returned by Request when nothing is subscribed to the
// subject.
var ErrNoResponders = errors.New("bus: no responders")

// Options configures authentication and TLS for a NATS connection. Leaving
// every field empty connects using any credentials carried in the URL alone.
type Options struct {
	// User and Password authenticate with NATS user/password auth.
	User     string
	Password string
	// Token authenticates with NATS token auth.
	Token string
	// CredsFile is the path to a NATS .creds file (JWT and NKey seed).
	CredsFile string
	// NKeyFile is the path to a NATS NKey seed file.
	NKeyFile string
	// TLSCA is the path to a PEM CA bundle for verifying the NATS server.
	TLSCA string
	// TLSCert and TLSKey are paths to a PEM client certificate and key for mTLS.
	TLSCert string
	TLSKey  string
}

func (o Options) natsOptions() ([]nats.Option, error) {
	if (o.User == "") != (o.Password == "") {
		return nil, errors.New("bus: NATS_USER and NATS_PASSWORD must both be set")
	}
	if (o.TLSCert == "") != (o.TLSKey == "") {
		return nil, errors.New("bus: NATS_TLS_CERT and NATS_TLS_KEY must both be set")
	}
	var authMethods []string
	var opts []nats.Option
	if o.User != "" {
		authMethods = append(authMethods, "user/password")
		opts = append(opts, nats.UserInfo(o.User, o.Password))
	}
	if o.Token != "" {
		authMethods = append(authMethods, "token")
		opts = append(opts, nats.Token(o.Token))
	}
	if o.CredsFile != "" {
		authMethods = append(authMethods, "creds file")
		opts = append(opts, nats.UserCredentials(o.CredsFile))
	}
	if o.NKeyFile != "" {
		authMethods = append(authMethods, "nkey file")
		nkeyOpt, err := nats.NkeyOptionFromSeed(o.NKeyFile)
		if err != nil {
			return nil, fmt.Errorf("bus: nkey file %s: %w", o.NKeyFile, err)
		}
		opts = append(opts, nkeyOpt)
	}
	if len(authMethods) > 1 {
		return nil, fmt.Errorf("bus: multiple NATS auth methods configured (%s); set only one", strings.Join(authMethods, ", "))
	}
	if o.TLSCA != "" {
		opts = append(opts, nats.RootCAs(o.TLSCA))
	}
	if o.TLSCert != "" {
		opts = append(opts, nats.ClientCert(o.TLSCert, o.TLSKey))
	}
	return opts, nil
}

// RedactURL strips credentials (user:password or token) from a NATS URL or
// comma-separated list of URLs so it is safe for logs and error messages.
func RedactURL(raw string) string {
	parts := strings.Split(raw, ",")
	for i, part := range parts {
		entry := strings.TrimSpace(part)
		parts[i] = entry
		at := strings.LastIndex(entry, "@")
		if at < 0 {
			continue
		}
		// Credentials run from the scheme, when there is one, to the last @.
		start := 0
		if scheme := strings.Index(entry, schemeSep); scheme >= 0 && scheme+len(schemeSep) <= at {
			start = scheme + len(schemeSep)
		}
		parts[i] = entry[:start] + redacted + entry[at:]
	}
	return strings.Join(parts, ",")
}

const (
	// schemeSep ends a URL's scheme.
	schemeSep = "://"
	// redacted stands in for a URL's credentials.
	redacted = "REDACTED"
)

// errBadURL stands in for a parse error, which quotes the URL it was given.
var errBadURL = errors.New("the URL does not parse, check that its credentials are percent-encoded")

// Bus is one NATS connection.
type Bus struct {
	nc *nats.Conn
}

// Connect dials url with opts and waits for the connection.
func Connect(url, name string, opts Options) (*Bus, error) {
	extra, err := opts.natsOptions()
	if err != nil {
		return nil, err
	}
	natsOpts := append([]nats.Option{
		nats.Name(name),
		nats.MaxReconnects(-1),
		nats.ReconnectWait(time.Second),
	}, extra...)
	nc, err := nats.Connect(url, natsOpts...)
	if err != nil {
		// A parse error quotes the URL, and its reason can quote part of a password.
		var parseErr *neturl.Error
		if errors.As(err, &parseErr) {
			err = errBadURL
		}
		return nil, fmt.Errorf("bus: connect %s: %w", RedactURL(url), err)
	}
	return &Bus{nc: nc}, nil
}

// Close drains the connection so in-flight replies are delivered.
func (b *Bus) Close() { _ = b.nc.Drain() }

// Flush waits until NATS has processed everything published on b.
func (b *Bus) Flush(ctx context.Context) error { return b.nc.FlushWithContext(ctx) }

// Publish sends msg on subject and forgets it.
func (b *Bus) Publish(subject string, msg proto.Message) error {
	data, err := proto.Marshal(msg)
	if err != nil {
		return err
	}
	return b.nc.Publish(subject, data)
}

// Request sends req on subject and decodes the single reply into resp,
// bounded by ctx.
func (b *Bus) Request(ctx context.Context, subject string, req, resp proto.Message) error {
	data, err := proto.Marshal(req)
	if err != nil {
		return err
	}
	m, err := b.nc.RequestWithContext(ctx, subject, data)
	switch {
	case errors.Is(err, nats.ErrNoResponders):
		return ErrNoResponders
	case err != nil:
		return fmt.Errorf("bus: request %s: %w", subject, err)
	}
	return proto.Unmarshal(m.Data, resp)
}

// First sends req to every subscriber of subject and returns the first
// reply that accept takes. It stops early once expect replies have arrived;
// when none was accepted it returns the last one, so the caller can report
// why. With no replies at all it returns ErrNoResponders, or ctx's error.
func (b *Bus) First(ctx context.Context, subject string, req proto.Message, expect int, newResp func() proto.Message, accept func(proto.Message) bool) (proto.Message, error) {
	data, err := proto.Marshal(req)
	if err != nil {
		return nil, err
	}
	inbox := nats.NewInbox()
	sub, err := b.nc.SubscribeSync(inbox)
	if err != nil {
		return nil, fmt.Errorf("bus: request %s: %w", subject, err)
	}
	defer func() { _ = sub.Unsubscribe() }()
	if err := b.nc.PublishRequest(subject, inbox, data); err != nil {
		return nil, fmt.Errorf("bus: request %s: %w", subject, err)
	}

	var last proto.Message
	for got := 0; got < max(expect, 1); {
		m, err := sub.NextMsgWithContext(ctx)
		switch {
		case errors.Is(err, nats.ErrNoResponders):
			return nil, ErrNoResponders
		case err != nil && last != nil:
			return last, nil
		case err != nil:
			return nil, fmt.Errorf("bus: request %s: %w", subject, err)
		}
		got++
		resp := newResp()
		if err := proto.Unmarshal(m.Data, resp); err != nil {
			continue
		}
		if accept(resp) {
			return resp, nil
		}
		last = resp
	}
	return last, nil
}

// Gather sends req on subject and collects every reply that arrives within
// window, decoding each with newResp. It is how the server asks all hosts
// at once.
func (b *Bus) Gather(ctx context.Context, subject string, req proto.Message, window time.Duration, newResp func() proto.Message) ([]proto.Message, error) {
	data, err := proto.Marshal(req)
	if err != nil {
		return nil, err
	}
	inbox := nats.NewInbox()
	sub, err := b.nc.SubscribeSync(inbox)
	if err != nil {
		return nil, fmt.Errorf("bus: gather %s: %w", subject, err)
	}
	defer func() { _ = sub.Unsubscribe() }()
	if err := b.nc.PublishRequest(subject, inbox, data); err != nil {
		return nil, fmt.Errorf("bus: gather %s: %w", subject, err)
	}

	deadline := time.Now().Add(window)
	var out []proto.Message
	for {
		remaining := time.Until(deadline)
		if remaining <= 0 || ctx.Err() != nil {
			return out, nil
		}
		m, err := sub.NextMsg(remaining)
		if err != nil {
			return out, nil // timeout ends the window
		}
		resp := newResp()
		if err := proto.Unmarshal(m.Data, resp); err != nil {
			continue
		}
		out = append(out, resp)
	}
}

// Handler answers one request. Returning a nil reply sends nothing, which
// a requester sees as a timeout; handlers should reply with an error
// message instead whenever they can.
type Handler func(ctx context.Context, data []byte) (reply proto.Message)

// Subscribe handles messages on subject one at a time, in the order they
// arrive; use it for events whose order matters. With a queue, only one
// member of the group sees each message. The subscription lives until
// Unsubscribe.
func (b *Bus) Subscribe(ctx context.Context, subject, queue string, h Handler) (*Subscription, error) {
	return b.subscribe(ctx, subject, queue, h, false)
}

// Serve handles requests on subject concurrently, each on its own
// goroutine, so a slow request never holds up the next one. The handler
// bounds its own load. Use it for request/reply work.
func (b *Bus) Serve(ctx context.Context, subject, queue string, h Handler) (*Subscription, error) {
	return b.subscribe(ctx, subject, queue, h, true)
}

func (b *Bus) subscribe(ctx context.Context, subject, queue string, h Handler, concurrent bool) (*Subscription, error) {
	cb := func(m *nats.Msg) {
		if concurrent {
			go respond(ctx, m, h)
			return
		}
		respond(ctx, m, h)
	}
	var sub *nats.Subscription
	var err error
	if queue == "" {
		sub, err = b.nc.Subscribe(subject, cb)
	} else {
		sub, err = b.nc.QueueSubscribe(subject, queue, cb)
	}
	if err != nil {
		return nil, fmt.Errorf("bus: subscribe %s: %w", subject, err)
	}
	return &Subscription{sub: sub}, nil
}

func respond(ctx context.Context, m *nats.Msg, h Handler) {
	reply := h(ctx, m.Data)
	if reply == nil || m.Reply == "" {
		return
	}
	data, err := proto.Marshal(reply)
	if err != nil {
		return
	}
	_ = m.Respond(data)
}

// Subscription is one live subscription.
type Subscription struct{ sub *nats.Subscription }

// Unsubscribe stops delivery.
func (s *Subscription) Unsubscribe() { _ = s.sub.Unsubscribe() }
