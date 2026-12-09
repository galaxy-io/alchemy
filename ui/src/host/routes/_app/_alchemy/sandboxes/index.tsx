import { createFileRoute } from "@tanstack/react-router";

import SandboxesPage from "@/pages/sandboxes/SandboxesPage";

import { sandboxesRouteOptions } from "@/module/routes";

export const Route = createFileRoute("/_app/_alchemy/sandboxes/")({
  ...sandboxesRouteOptions,
  component: SandboxesPage,
});
