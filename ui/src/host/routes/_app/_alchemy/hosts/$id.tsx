import { createFileRoute } from "@tanstack/react-router";

import HostPage from "@/pages/hosts/HostPage";

import { hostRouteOptions } from "@/module/routes";

export const Route = createFileRoute("/_app/_alchemy/hosts/$id")({
  ...hostRouteOptions,
  component: HostPage,
});
