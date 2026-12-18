import { createFileRoute } from "@tanstack/react-router";

import HostFunctionsPage from "@/pages/hosts/HostFunctionsPage";

import { hostFunctionsRouteOptions } from "@/module/routes";

export const Route = createFileRoute("/_app/_alchemy/hosts/$id/functions")({
  ...hostFunctionsRouteOptions,
  component: HostFunctionsPage,
});
