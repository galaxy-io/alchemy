import { createFileRoute } from "@tanstack/react-router";

import SandboxesOverviewPage from "@/pages/sandboxes/SandboxesOverviewPage";

import { sandboxesOverviewRouteOptions } from "@/module/routes";

export const Route = createFileRoute("/_app/_alchemy/sandboxes/overview")({
  ...sandboxesOverviewRouteOptions,
  component: SandboxesOverviewPage,
});
