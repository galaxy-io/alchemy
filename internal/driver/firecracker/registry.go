package firecracker

import (
	"fmt"
	"net"
	"net/http"
	"net/netip"
	"path"
	"strings"
	"syscall"
	"time"

	"github.com/google/go-containerregistry/pkg/v1/remote"
)

// registryAllowed reports whether images may come from reg, a registry
// host with its port, under allow. An empty allow admits any registry.
func registryAllowed(allow []string, reg string) bool {
	if len(allow) == 0 {
		return true
	}
	for _, pattern := range allow {
		if ok, _ := path.Match(pattern, reg); ok {
			return true
		}
	}
	return false
}

// checkRegistryAllow rejects patterns path.Match cannot use.
func checkRegistryAllow(allow []string) error {
	for _, pattern := range allow {
		if _, err := path.Match(pattern, ""); err != nil {
			return fmt.Errorf("REGISTRY_ALLOW %q: %w", pattern, err)
		}
	}
	return nil
}

// registryTrusted reports whether repo, such as ghcr.io/org/app, is under one
// of trusted's repository prefixes.
func registryTrusted(trusted []string, repo string) bool {
	for _, prefix := range trusted {
		prefix = strings.TrimSuffix(prefix, "/")
		if prefix != "" && (repo == prefix || strings.HasPrefix(repo, prefix+"/")) {
			return true
		}
	}
	return false
}

// publicTransport pulls images from registries the operator does not run: it
// refuses to connect to any address in deny, redirects and token realms included.
func publicTransport(deny []string) (http.RoundTripper, error) {
	prefixes := make([]netip.Prefix, len(deny))
	for i, d := range deny {
		p, err := netip.ParsePrefix(d)
		if err != nil {
			return nil, fmt.Errorf("deny range %q: %w", d, err)
		}
		prefixes[i] = p
	}
	base, ok := remote.DefaultTransport.(*http.Transport)
	if !ok {
		return nil, fmt.Errorf("registry transport is a %T", remote.DefaultTransport)
	}
	t := base.Clone()
	// A proxy would make the dial check see the proxy, not the registry.
	t.Proxy = nil
	dialer := &net.Dialer{
		Timeout:   registryDialTimeout,
		KeepAlive: registryDialTimeout,
		Control: func(_, address string, _ syscall.RawConn) error {
			ap, err := netip.ParseAddrPort(address)
			if err != nil {
				return err
			}
			if a := ap.Addr().Unmap(); !publicAddr(a, prefixes) {
				return fmt.Errorf("registry address %s is not public", a)
			}
			return nil
		},
	}
	t.DialContext = dialer.DialContext
	return t, nil
}

// registryDialTimeout matches go-containerregistry's default transport.
const registryDialTimeout = 30 * time.Second

// publicAddr reports whether a is a global unicast address outside deny.
func publicAddr(a netip.Addr, deny []netip.Prefix) bool {
	if !a.IsGlobalUnicast() || a.IsPrivate() {
		return false
	}
	for _, p := range deny {
		if p.Contains(a) {
			return false
		}
	}
	return true
}
