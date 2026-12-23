package host

import (
	"errors"
	"log/slog"
	"slices"
	"testing"
	"time"

	hostv1 "github.com/galaxy-io/alchemy/api/host/v1"
	"github.com/galaxy-io/alchemy/internal/driver"
)

// fakeDisks is a driver that holds sandbox disks and nothing else.
type fakeDisks struct {
	driver.Sandboxes
	cacheBytes int64
	disks      []driver.SandboxDisk
}

func (f *fakeDisks) DiskUsage() driver.DiskUsage {
	return driver.DiskUsage{CacheBytes: f.cacheBytes, Disks: slices.Clone(f.disks)}
}

func (f *fakeDisks) RemoveDisk(id string) error {
	f.disks = slices.DeleteFunc(f.disks, func(d driver.SandboxDisk) bool { return d.ID == id })
	return nil
}

func (f *fakeDisks) ids() []string {
	ids := make([]string, len(f.disks))
	for i, d := range f.disks {
		ids[i] = d.ID
	}
	return ids
}

func diskHost(budgetMiB int64, f *fakeDisks) *Host {
	return &Host{
		cfg:        Config{DiskMiB: budgetMiB},
		log:        slog.New(slog.DiscardHandler),
		sandboxer:  f,
		sandboxes:  map[string]*liveSandbox{},
		backups:    map[string]*diskBackup{},
		diskClaims: map[string]int64{},
	}
}

func disk(id string, mib int64, age time.Duration, saved bool) driver.SandboxDisk {
	return driver.SandboxDisk{ID: id, SizeBytes: mib * bytesPerMiB, UsedAt: time.Now().Add(-age), Saved: saved}
}

func wants(id string, mib uint32) *hostv1.SandboxSpec {
	return &hostv1.SandboxSpec{Id: id, DiskMib: mib}
}

func TestClaimDisk(t *testing.T) {
	t.Run("no budget is no limit", func(t *testing.T) {
		h := diskHost(0, &fakeDisks{disks: []driver.SandboxDisk{disk("a", 100, time.Hour, false)}})
		if err := h.claimDisk(wants("new", 1000)); err != nil {
			t.Fatal(err)
		}
	})
	t.Run("caches and disks at full size count", func(t *testing.T) {
		f := &fakeDisks{cacheBytes: 20 * bytesPerMiB, disks: []driver.SandboxDisk{disk("a", 50, time.Hour, false)}}
		h := diskHost(100, f)
		if err := h.claimDisk(wants("fits", 30)); err != nil {
			t.Fatal(err)
		}
		// The first claim's disk is not made yet and still holds its room.
		if err := h.claimDisk(wants("late", 1)); !errors.Is(err, errNoDisk) {
			t.Fatalf("got %v, want errNoDisk", err)
		}
		h.unclaimDisk("fits")
		if err := h.claimDisk(wants("late", 1)); err != nil {
			t.Fatal(err)
		}
	})
	t.Run("a disk the host holds needs no room", func(t *testing.T) {
		h := diskHost(100, &fakeDisks{disks: []driver.SandboxDisk{disk("a", 100, time.Hour, false)}})
		if err := h.claimDisk(wants("a", 100)); err != nil {
			t.Fatal(err)
		}
	})
	t.Run("drops backed up disks longest unused first", func(t *testing.T) {
		f := &fakeDisks{disks: []driver.SandboxDisk{
			disk("new", 40, time.Minute, true),
			disk("unsaved", 40, 3*time.Hour, false),
			disk("old", 40, 2*time.Hour, true),
			disk("running", 40, 4*time.Hour, true),
		}}
		h := diskHost(160, f)
		h.sandboxes["running"] = &liveSandbox{}
		if err := h.claimDisk(wants("next", 40)); err != nil {
			t.Fatal(err)
		}
		if got, want := f.ids(), []string{"new", "unsaved", "running"}; !slices.Equal(got, want) {
			t.Fatalf("kept %v, want %v", got, want)
		}
	})
	t.Run("refuses when nothing more can go", func(t *testing.T) {
		f := &fakeDisks{disks: []driver.SandboxDisk{
			disk("saved", 40, time.Hour, true),
			disk("unsaved", 40, time.Hour, false),
			disk("backing-up", 40, time.Hour, true),
		}}
		h := diskHost(120, f)
		h.backups["backing-up"] = &diskBackup{}
		if err := h.claimDisk(wants("big", 100)); !errors.Is(err, errNoDisk) {
			t.Fatalf("got %v, want errNoDisk", err)
		}
		if got, want := f.ids(), []string{"saved", "unsaved", "backing-up"}; !slices.Equal(got, want) {
			t.Fatalf("kept %v, want %v: a refused claim dropped a disk", got, want)
		}
		if sandboxError(errNoDisk).GetCode() != codeNoDisk {
			t.Fatal("a full disk budget is not told apart from other refusals")
		}
	})
}

func (f *fakeDisks) DiskPath(id string) string { return "/nonexistent/" + id }

func TestDisklessRefusalLetsTheSandboxMove(t *testing.T) {
	h := diskHost(100, &fakeDisks{})
	ran := &hostv1.SandboxSpec{Id: "gone", Digest: "sha256:abc"}
	if code := sandboxError(h.diskless(ran, errNoSlot)).GetCode(); code != codeNoDisk {
		t.Fatalf("a full host without the disk answered %q, want %q", code, codeNoDisk)
	}
	if code := sandboxError(h.diskless(&hostv1.SandboxSpec{Id: "new"}, errNoSlot)).GetCode(); code != "unavailable" {
		t.Fatalf("a full host answered %q for a new sandbox, want unavailable", code)
	}
}
