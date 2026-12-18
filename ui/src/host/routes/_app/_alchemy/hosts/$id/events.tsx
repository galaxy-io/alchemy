import { createFileRoute } from "@tanstack/react-router";

import HostEventsPage from "@/pages/hosts/HostEventsPage";

import { hostEventsRouteOptions } from "@/module/routes";

export const Route = createFileRoute("/_app/_alchemy/hosts/$id/events")({
  ...hostEventsRouteOptions,
  component: HostEventsPage,
});
