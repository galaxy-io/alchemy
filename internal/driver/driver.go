// Package driver is the seam between the control plane and whatever actually
// runs function code on a host.
package driver

import (
	"context"
	"io"
	"time"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	supervisorv1 "github.com/galaxy-io/alchemy/api/supervisor/v1"
)

// Artifact is a built function version: everything needed to start a instance
// for it without consulting the spec again.
type Artifact struct {
	// ID is the host's id for the artifact, which keys its snapshot.
	ID string
	// Image is the immutable reference the instance runs.
	Image string
	// Digest is reported as FunctionVersion.image_digest.
	Digest string
	// Layers are the digests of the layers extracted over the image, in order.
	Layers []string
	// RootfsBytes is the size of the built root filesystem, when there is one.
	RootfsBytes int64
	Argv        []string
	Env         map[string]string
	WorkingDir  string
	// User is the USER of a trusted image, which only a compile runs as.
	User      string
	Protocol  supervisorv1.Protocol
	VCPUs     uint32
	MemoryMiB uint32
	// Egress gives the instance outbound network access.
	Egress bool
}

// Driver turns function versions into runnable instances on one host.
type Driver interface {
	// Build prepares everything needed to start a instance for spec, sized
	// by resources, with layers extracted over its image in order.
	Build(ctx context.Context, spec *functionsv1.FunctionSpec, resources *functionsv1.Resources, layers []Layer) (*Artifact, error)
	// Snapshot boots a once, starts it and keeps its state, so Acquire
	// restores it instead of booting. A driver without snapshots does
	// nothing.
	Snapshot(ctx context.Context, a *Artifact) error
	// Acquire returns a started instance ready to take one invocation.
	Acquire(ctx context.Context, a *Artifact) (Instance, functionsv1.StartKind, error)
	// Forget drops what was kept for a: its snapshot, and its drives unless
	// an artifact in keep shares them. Running instances keep what they
	// hold.
	Forget(ctx context.Context, a *Artifact, keep []*Artifact) error
	// Info describes the host-side pieces the driver runs with.
	Info(ctx context.Context) HostInfo
}

// Layer is a tar archive, plain or gzipped, extracted over an image.
type Layer struct {
	// SHA256 is the archive's content digest, in hex.
	SHA256 string
	// Open reads the archive. Build only calls it when it has no root
	// filesystem for the image and layers yet.
	Open func(ctx context.Context) (io.ReadCloser, error)
}

// Instance is one running instance of a function version.
type Instance interface {
	// ID identifies the instance for the life of the host process.
	ID() string
	// Invoke runs one invocation, writing the function's stderr to logs as
	// it arrives.
	Invoke(ctx context.Context, req *supervisorv1.InvokeRequest, logs io.Writer) (*supervisorv1.InvokeResult, error)
	// Release destroys the instance.
	Release(ctx context.Context)
}

// Image is an image resolved in its registry, with its root filesystem
// built on this host.
type Image struct {
	// Digest pins the image, and keys its root filesystem.
	Digest      string
	RootfsBytes int64
	Env         map[string]string
	WorkingDir  string
}

// Sandbox is a long-lived instance with a writable disk of its own.
type Sandbox struct {
	// ID names the sandbox's disk, which outlives the instance.
	ID string
	// Digest, Env and WorkingDir are the Image's.
	Digest     string
	Env        map[string]string
	WorkingDir string
	Hostname   string
	VCPUs      uint32
	MemoryMiB  uint32
	// DiskMiB sizes a new disk. Zero starts only on a disk that exists.
	DiskMiB uint32
	// Egress gives the sandbox outbound network access.
	Egress bool
}

// Sandboxes runs sandboxes on one host.
type Sandboxes interface {
	// Image resolves ref and builds its root filesystem. Unlike Build it
	// needs no command: a sandbox runs whatever Exec is given.
	Image(ctx context.Context, ref string) (*Image, error)
	// StartSandbox boots sb on its disk, making one of DiskMiB when there is none.
	StartSandbox(ctx context.Context, sb *Sandbox) (SandboxInstance, error)
	// RemoveDisk deletes the disk of a sandbox that is not running.
	RemoveDisk(id string) error
	// DiskPath is where id's disk is, whether or not it exists.
	DiskPath(id string) string
	// DiskUsage is what the host's caches and sandbox disks take on disk.
	DiskUsage() DiskUsage
	// MarkDiskSaved records that id's disk, as it is now, has a backup.
	MarkDiskSaved(id string) error
}

// DiskUsage is the bytes a host's files really take, holes left out.
type DiskUsage struct {
	// CacheBytes is the root filesystems, layer drives and snapshots.
	CacheBytes int64
	Disks      []SandboxDisk
}

// SandboxDisk is one sandbox's disk on the host.
type SandboxDisk struct {
	ID string
	// SizeBytes is what the disk may grow to and Bytes what it takes now.
	SizeBytes, Bytes int64
	UsedAt           time.Time
	// Saved is whether the disk has a backup and has not changed since.
	Saved bool
}

// SandboxInstance is one running sandbox.
type SandboxInstance interface {
	// ID identifies the instance for the life of the host process.
	ID() string
	// Exec runs one command, writing its output as it arrives.
	Exec(ctx context.Context, req *supervisorv1.ExecRequest, stdout, stderr io.Writer) (*supervisorv1.ExecResult, error)
	// OpenShell runs a process on a terminal, handing each event to send as
	// it arrives. Ending ctx hangs the terminal up.
	OpenShell(ctx context.Context, req *supervisorv1.OpenShellRequest, send func(*supervisorv1.OpenShellResponse) error) error
	// WriteShell types into an open terminal session.
	WriteShell(ctx context.Context, req *supervisorv1.WriteShellRequest) error
	// ResizeShell changes an open terminal session's window size.
	ResizeShell(ctx context.Context, req *supervisorv1.ResizeShellRequest) error
	// Stats reads what the guest uses right now.
	Stats(ctx context.Context) (*supervisorv1.StatsResponse, error)
	// Exited is closed once the instance is gone, stopped or not.
	Exited() <-chan struct{}
	// Stop ends the guest's processes, flushes the disk and destroys the
	// instance. The disk stays. With ifIdle set it reports false and does
	// nothing unless the sandbox has been idle that long.
	Stop(ctx context.Context, ifIdle time.Duration) (bool, error)
	// Release destroys the instance at once. The disk stays, as it is.
	Release(ctx context.Context)
}

// HostInfo is what the driver knows about its host.
type HostInfo struct {
	FirecrackerVersion string
	Kernel             string
	RootfsCacheBytes   int64
	RootfsCacheImages  int32
	// Images are the root filesystems in the cache, largest first.
	Images []CachedImage
}

// CachedImage is one root filesystem in the cache.
type CachedImage struct {
	Digest    string
	SizeBytes int64
	UsedAt    time.Time
	// IsBuilder marks the image the driver builds others in.
	IsBuilder bool
}

// SupervisorProtocol maps the public protocol enum onto the supervisor's.
func SupervisorProtocol(p functionsv1.InvocationProtocol) supervisorv1.Protocol {
	switch p {
	case functionsv1.InvocationProtocol_INVOCATION_PROTOCOL_EXEC:
		return supervisorv1.Protocol_PROTOCOL_EXEC
	case functionsv1.InvocationProtocol_INVOCATION_PROTOCOL_RUNTIME_API:
		return supervisorv1.Protocol_PROTOCOL_RUNTIME_API
	default:
		return supervisorv1.Protocol_PROTOCOL_UNSPECIFIED
	}
}

// StartRequest is the supervisor configuration for a.
func (a *Artifact) StartRequest() *supervisorv1.StartRequest {
	return &supervisorv1.StartRequest{
		Argv:       a.Argv,
		Env:        a.Env,
		WorkingDir: a.WorkingDir,
		Protocol:   a.Protocol,
		User:       a.User,
	}
}
