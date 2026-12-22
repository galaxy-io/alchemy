package server

import (
	"google.golang.org/protobuf/reflect/protoreflect"

	"github.com/galaxy-io/latchkey"
	authv1 "github.com/galaxy-io/modules/identity/auth/v1"

	functionsv1 "github.com/galaxy-io/alchemy/api/functions/v1"
	metricsv1 "github.com/galaxy-io/alchemy/api/metrics/v1"
	sandboxesv1 "github.com/galaxy-io/alchemy/api/sandboxes/v1"
)

// LatchkeyDomain is the domain alchemy registers its kinds under, so a
// function is alchemy.function in Latchkey.
const LatchkeyDomain = "alchemy"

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
