import { createFileRoute } from "@tanstack/react-router";

import FunctionsOverviewPage from "@/pages/functions/FunctionsOverviewPage";

import { functionsOverviewRouteOptions } from "@/module/routes";

export const Route = createFileRoute("/_app/_alchemy/functions/overview")({
  ...functionsOverviewRouteOptions,
  component: FunctionsOverviewPage,
});
