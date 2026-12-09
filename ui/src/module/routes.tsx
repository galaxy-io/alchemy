import type { FC } from "react";

import type { ErrorComponentProps } from "@tanstack/react-router";

import FunctionNotFoundPage from "@/pages/functions/FunctionNotFoundPage";
import SandboxNotFoundPage from "@/pages/sandboxes/SandboxNotFoundPage";

import AlchemyErrorComponent from "@/module/AlchemyErrorComponent";
import AlchemyFunctionErrorComponent from "@/module/AlchemyFunctionErrorComponent";
import AlchemyPendingComponent from "@/module/AlchemyPendingComponent";
import AlchemySandboxErrorComponent from "@/module/AlchemySandboxErrorComponent";
import {
  alchemyLayoutSearchSchema,
  functionSearchSchema,
  functionsSearchSchema,
  functionWorkbenchSearchSchema,
  invocationsSearchSchema,
  observabilitySearchSchema,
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

export const observabilityRouteOptions = createAlchemyRouteOptions({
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

export const sandboxesRouteOptions = createAlchemyRouteOptions({
  validateSearch: sandboxesSearchSchema,
});

export const sandboxRouteOptions = createAlchemyRouteOptions({
  validateSearch: sandboxSearchSchema,
  errorComponent: AlchemySandboxErrorComponent,
  notFoundComponent: SandboxNotFoundPage,
});

export const hostsRouteOptions = createAlchemyRouteOptions({});

export const invocationsRouteOptions = createAlchemyRouteOptions({
  validateSearch: invocationsSearchSchema,
});
