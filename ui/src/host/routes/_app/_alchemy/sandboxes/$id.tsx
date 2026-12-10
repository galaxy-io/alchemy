import { createFileRoute } from "@tanstack/react-router";

import SandboxPage from "@/pages/sandboxes/SandboxPage";

import { sandboxRouteOptions } from "@/module/routes";

export const Route = createFileRoute("/_app/_alchemy/sandboxes/$id")({
  ...sandboxRouteOptions,
  component: SandboxPage,
});
