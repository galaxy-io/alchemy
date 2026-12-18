import { createFileRoute } from "@tanstack/react-router";

import HostSandboxesPage from "@/pages/hosts/HostSandboxesPage";

import { hostSandboxesRouteOptions } from "@/module/routes";

export const Route = createFileRoute("/_app/_alchemy/hosts/$id/sandboxes")({
  ...hostSandboxesRouteOptions,
  component: HostSandboxesPage,
});
