import { createFileRoute } from "@tanstack/react-router";

import EventsPage from "@/pages/events/EventsPage";

import { functionsEventsRouteOptions } from "@/module/routes";

export const Route = createFileRoute("/_app/_alchemy/functions/events")({
  ...functionsEventsRouteOptions,
  component: EventsPage,
});
