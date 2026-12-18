import type { FC } from "react";

import type { ErrorComponentProps } from "@tanstack/react-router";

import FunctionNotFoundPage from "@/pages/functions/FunctionNotFoundPage";
import HostNotFoundPage from "@/pages/hosts/HostNotFoundPage";
import SandboxNotFoundPage from "@/pages/sandboxes/SandboxNotFoundPage";

import AlchemyErrorComponent from "@/module/AlchemyErrorComponent";
import AlchemyFunctionErrorComponent from "@/module/AlchemyFunctionErrorComponent";
import AlchemyHostErrorComponent from "@/module/AlchemyHostErrorComponent";
import AlchemyPendingComponent from "@/module/AlchemyPendingComponent";
import AlchemySandboxErrorComponent from "@/module/AlchemySandboxErrorComponent";
import {
  alchemyLayoutSearchSchema,
  eventsSearchSchema,
  functionSearchSchema,
  functionsSearchSchema,
  functionWorkbenchSearchSchema,
  hostEventsSearchSchema,
  hostFunctionsSearchSchema,
  hostOverviewSearchSchema,
  hostsSearchSchema,
  invocationsSearchSchema,
  observabilitySearchSchema,
  sandboxesOverviewSearchSchema,
  sandboxesSearchSchema,
  sandboxSearchSchema,
} from "@/module/schemas";

interface AlchemyRouteComponents {
  errorComponent: FC<ErrorComponentProps>;
  pendingComponent: FC;
}

const createAlchemyRouteOptions = <TOptions extends object>(
  options: TOptions,
): AlchemyRouteComponents & TOptions => ({
  errorComponent: AlchemyErrorComponent,
  pendingComponent: AlchemyPendingComponent,
  ...options,
});

export const alchemyLayoutRouteOptions = createAlchemyRouteOptions({
  validateSearch: alchemyLayoutSearchSchema,
  staticData: { alchemy: true },
});

export const alchemyNotFoundRouteOptions = createAlchemyRouteOptions({});

export const functionsOverviewRouteOptions = createAlchemyRouteOptions({
  validateSearch: observabilitySearchSchema,
});

export const functionsRouteOptions = createAlchemyRouteOptions({
  validateSearch: functionsSearchSchema,
});

export const functionRouteOptions = createAlchemyRouteOptions({
  validateSearch: functionSearchSchema,
  errorComponent: AlchemyFunctionErrorComponent,
  notFoundComponent: FunctionNotFoundPage,
});

export const functionOverviewRouteOptions = createAlchemyRouteOptions({});

export const functionWorkbenchRouteOptions = createAlchemyRouteOptions({
  validateSearch: functionWorkbenchSearchSchema,
});

export const functionContractRouteOptions = createAlchemyRouteOptions({});

export const functionVersionsRouteOptions = createAlchemyRouteOptions({});

export const functionInvocationsRouteOptions = createAlchemyRouteOptions({
  validateSearch: invocationsSearchSchema,
});

export const functionSettingsRouteOptions = createAlchemyRouteOptions({});

export const sandboxesOverviewRouteOptions = createAlchemyRouteOptions({
  validateSearch: sandboxesOverviewSearchSchema,
});

export const sandboxesRouteOptions = createAlchemyRouteOptions({
  validateSearch: sandboxesSearchSchema,
});

export const sandboxRouteOptions = createAlchemyRouteOptions({
  validateSearch: sandboxSearchSchema,
  errorComponent: AlchemySandboxErrorComponent,
  notFoundComponent: SandboxNotFoundPage,
});

export const hostsRouteOptions = createAlchemyRouteOptions({
  validateSearch: hostsSearchSchema,
});

export const hostRouteOptions = createAlchemyRouteOptions({
  errorComponent: AlchemyHostErrorComponent,
  notFoundComponent: HostNotFoundPage,
});

export const hostOverviewRouteOptions = createAlchemyRouteOptions({
  validateSearch: hostOverviewSearchSchema,
});

export const hostFunctionsRouteOptions = createAlchemyRouteOptions({
  validateSearch: hostFunctionsSearchSchema,
});

export const hostSandboxesRouteOptions = createAlchemyRouteOptions({});

export const hostEventsRouteOptions = createAlchemyRouteOptions({
  validateSearch: hostEventsSearchSchema,
});

export const functionsEventsRouteOptions = createAlchemyRouteOptions({
  validateSearch: eventsSearchSchema,
});
