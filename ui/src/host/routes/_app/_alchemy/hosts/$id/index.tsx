import { createFileRoute } from "@tanstack/react-router";

import HostOverviewPage from "@/pages/hosts/HostOverviewPage";

import { hostOverviewRouteOptions } from "@/module/routes";

export const Route = createFileRoute("/_app/_alchemy/hosts/$id/")({
  ...hostOverviewRouteOptions,
  component: HostOverviewPage,
});
