import { useCallback } from "react";

import {
  type UseNavigateResult,
  useMatches,
  useMatchRoute,
  useNavigate,
  useParams,
  useRouter,
  useSearch,
} from "@tanstack/react-router";

import { EVENTS_DEFAULT_WORKLOAD_FILTER } from "@/components/events/constants";
import { INVOCATIONS_DEFAULT_TIMEFRAME } from "@/components/invocations/constants";
import { MetricGroup } from "@/components/metrics/types";
import {
  SANDBOXES_DEFAULT_METRIC_GROUP,
  SANDBOXES_DEFAULT_VCPU_GROUP,
} from "@/components/sandboxes/constants";

import {
  OBSERVABILITY_DEFAULT_INVOCATIONS_GROUP,
  OBSERVABILITY_DEFAULT_LATENCY_GROUP,
  OBSERVABILITY_DEFAULT_TRAFFIC_FILL,
} from "@/pages/functions/observability/constants";
import { FUNCTION_WORKBENCH_DEFAULT_FILE } from "@/pages/functions/workbench/constants";
import {
  HOST_DEFAULT_ACTIVITY_FILTER,
  HOST_DEFAULT_MEMORY_GROUP,
  HOST_DEFAULT_SLOTS_GROUP,
  HOST_DEFAULT_VCPU_GROUP,
  HOST_DEFAULT_WORKLOAD_FILTER,
  HOSTS_DEFAULT_MEMORY_GROUP,
  HOSTS_DEFAULT_VCPU_GROUP,
  HOSTS_DEFAULT_WORKLOADS_GROUP,
} from "@/pages/hosts/constants";

import {
  type AlchemyPath,
  type AlchemyReturnSearch,
  createAlchemyFlowSearch,
} from "@/module/paths";
import {
  type AlchemyFlowSeed,
  type AlchemyLayoutSearch,
  alchemyLayoutSearchSchema,
  eventsSearchSchema,
  functionParamsSchema,
  functionSearchSchema,
  functionsSearchSchema,
  functionWorkbenchSearchSchema,
  hostEventsSearchSchema,
  hostFunctionsSearchSchema,
  hostOverviewSearchSchema,
  hostParamsSchema,
  hostsSearchSchema,
  invocationsSearchSchema,
  listSearchParamsSchema,
  observabilitySearchSchema,
  sandboxesOverviewSearchSchema,
  sandboxesSearchSchema,
  sandboxParamsSchema,
  sandboxSearchSchema,
} from "@/module/schemas";
import type { Flow } from "@/module/types";

const ROOT_PATH = "/";

interface AlchemySearchUpdateOptions {
  replace?: boolean;
}

interface AlchemyMatchRouteOptions {
  params?: Record<string, string>;
  fuzzy?: boolean;
}

export const useAlchemyMountedBase = () =>
  useMatches({
    select: (matches): string | undefined =>
      matches.find((match) => match.staticData.alchemy)?.fullPath,
  });

export const useAlchemyBase = (fallback?: string) =>
  (useAlchemyMountedBase() ?? fallback ?? ROOT_PATH) as typeof ROOT_PATH;

export const useAlchemyNavigate = (fallback?: string): UseNavigateResult<typeof ROOT_PATH> => {
  const base = useAlchemyBase(fallback);
  return useNavigate({ from: base });
};

export const useAlchemySearchUpdate = <TSearch extends object>() => {
  const navigate = useNavigate();
  return useCallback(
    (update: (prev: TSearch) => TSearch, { replace = false }: AlchemySearchUpdateOptions = {}) =>
      navigate({ to: ".", replace, search: update as never }),
    [navigate],
  );
};

export const useAlchemySearchParamChange = <TSearch extends object, TKey extends keyof TSearch>(
  param: TKey,
  defaultValue: NonNullable<TSearch[TKey]>,
) => {
  const updateSearch = useAlchemySearchUpdate<TSearch>();
  return (next: NonNullable<TSearch[TKey]>) =>
    void updateSearch((prev) => ({ ...prev, [param]: next === defaultValue ? undefined : next }), {
      replace: true,
    });
};

export const useAlchemySearchListChange = <TSearch extends object, TKey extends keyof TSearch>(
  param: TKey,
) => {
  const updateSearch = useAlchemySearchUpdate<TSearch>();
  return (next: NonNullable<TSearch[TKey]> & unknown[]) =>
    void updateSearch((prev) => ({ ...prev, [param]: next.length ? next : undefined }), {
      replace: true,
    });
};

export const useAlchemyFlowOpen = () => {
  const updateSearch = useAlchemySearchUpdate<AlchemyLayoutSearch>();
  return useCallback(
    (flow: Flow, seed?: AlchemyFlowSeed) =>
      void updateSearch((prev) => ({
        ...prev,
        ...createAlchemyFlowSearch(flow, seed),
        invocationId: undefined,
        invocationAttempt: undefined,
      })),
    [updateSearch],
  );
};

export const useAlchemyReturn = () => {
  const router = useRouter();
  return useCallback(
    (returnUrl: URL, result?: AlchemyReturnSearch) => {
      const url = new URL(returnUrl);
      for (const [key, value] of Object.entries(result ?? {})) {
        url.searchParams.set(key, String(value));
      }
      if (url.origin === window.location.origin) {
        router.history.replace(`${url.pathname}${url.search}${url.hash}`);
        return;
      }
      window.location.replace(url.href);
    },
    [router],
  );
};

export const useAlchemyMatchRoute = () => {
  const base = useAlchemyBase();
  const matchRoute = useMatchRoute();
  return useCallback(
    (to: AlchemyPath, { params, fuzzy = false }: AlchemyMatchRouteOptions = {}) =>
      matchRoute({ from: base, to, params, fuzzy } as Parameters<typeof matchRoute>[0]) !== false,
    [base, matchRoute],
  );
};

export const useAlchemyLayoutSearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => alchemyLayoutSearchSchema.parse(search),
  });

export const useListSearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => listSearchParamsSchema.parse(search),
  });

export const useObservabilitySearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => {
      const parsed = observabilitySearchSchema.parse(search);
      const invocationsGroup = parsed.invocationsGroup ?? OBSERVABILITY_DEFAULT_INVOCATIONS_GROUP;
      return {
        timeframe: parsed.timeframe ?? INVOCATIONS_DEFAULT_TIMEFRAME,
        traffic: parsed.traffic ?? OBSERVABILITY_DEFAULT_TRAFFIC_FILL,
        latencyGroup: parsed.latencyGroup ?? OBSERVABILITY_DEFAULT_LATENCY_GROUP,
        host: parsed.host,
        invocationsBucket: parsed.invocationsBucket,
        invocationsGroup,
        invocationsStatus:
          invocationsGroup === MetricGroup.STATUS ? parsed.invocationsStatus : undefined,
        invocationsFunction:
          invocationsGroup === MetricGroup.FUNCTION ? parsed.invocationsFunction : undefined,
      };
    },
  });

export const useHostsSearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => {
      const parsed = hostsSearchSchema.parse(search);
      return {
        timeframe: parsed.timeframe ?? INVOCATIONS_DEFAULT_TIMEFRAME,
        vcpuGroup: parsed.vcpuGroup ?? HOSTS_DEFAULT_VCPU_GROUP,
        memoryGroup: parsed.memoryGroup ?? HOSTS_DEFAULT_MEMORY_GROUP,
        workloadsGroup: parsed.workloadsGroup ?? HOSTS_DEFAULT_WORKLOADS_GROUP,
        allEvents: parsed.allEvents ?? false,
      };
    },
  });

export const useHostOverviewSearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => {
      const parsed = hostOverviewSearchSchema.parse(search);
      return {
        timeframe: parsed.timeframe ?? INVOCATIONS_DEFAULT_TIMEFRAME,
        vcpuGroup: parsed.vcpuGroup ?? HOST_DEFAULT_VCPU_GROUP,
        memoryGroup: parsed.memoryGroup ?? HOST_DEFAULT_MEMORY_GROUP,
        slotsGroup: parsed.slotsGroup ?? HOST_DEFAULT_SLOTS_GROUP,
        workload: parsed.workload ?? HOST_DEFAULT_WORKLOAD_FILTER,
      };
    },
  });

export const useHostFunctionsSearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => ({
      activity: hostFunctionsSearchSchema.parse(search).activity ?? HOST_DEFAULT_ACTIVITY_FILTER,
    }),
  });

export const useSandboxesOverviewSearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => {
      const parsed = sandboxesOverviewSearchSchema.parse(search);
      return {
        q: parsed.q,
        timeframe: parsed.timeframe ?? INVOCATIONS_DEFAULT_TIMEFRAME,
        runningGroup: parsed.runningGroup ?? SANDBOXES_DEFAULT_METRIC_GROUP,
        vcpuGroup: parsed.vcpuGroup ?? SANDBOXES_DEFAULT_VCPU_GROUP,
        memoryGroup: parsed.memoryGroup ?? SANDBOXES_DEFAULT_METRIC_GROUP,
        diskGroup: parsed.diskGroup ?? SANDBOXES_DEFAULT_METRIC_GROUP,
      };
    },
  });

export const useFunctionsSearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => functionsSearchSchema.parse(search),
  });

export const useSandboxesSearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => sandboxesSearchSchema.parse(search),
  });

export const useFunctionSearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => functionSearchSchema.parse(search),
  });

export const useInvocationsSearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => {
      const parsed = invocationsSearchSchema.parse(search);
      return {
        timeframe: parsed.timeframe ?? INVOCATIONS_DEFAULT_TIMEFRAME,
        statuses: parsed.statuses ?? [],
      };
    },
  });

export const useEventsSearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => {
      const parsed = eventsSearchSchema.parse(search);
      return {
        q: parsed.q,
        timeframe: parsed.timeframe ?? INVOCATIONS_DEFAULT_TIMEFRAME,
        kinds: parsed.kinds ?? [],
        functions: parsed.functions ?? [],
        hosts: parsed.hosts ?? [],
        statuses: parsed.statuses ?? [],
      };
    },
  });

export const useHostEventsSearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => {
      const parsed = hostEventsSearchSchema.parse(search);
      return {
        q: parsed.q,
        timeframe: parsed.timeframe ?? INVOCATIONS_DEFAULT_TIMEFRAME,
        kinds: parsed.kinds ?? [],
        workload: parsed.workload ?? EVENTS_DEFAULT_WORKLOAD_FILTER,
      };
    },
  });

export const useFunctionWorkbenchSearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => ({
      file: functionWorkbenchSearchSchema.parse(search).file ?? FUNCTION_WORKBENCH_DEFAULT_FILE,
    }),
  });

export const useFunctionParams = () =>
  useParams({ strict: false, select: (params) => functionParamsSchema.parse(params) });

export const useHostParams = () =>
  useParams({ strict: false, select: (params) => hostParamsSchema.parse(params) });

export const useSandboxParams = () =>
  useParams({ strict: false, select: (params) => sandboxParamsSchema.parse(params) });

export const useSandboxSearch = () =>
  useSearch({
    strict: false,
    structuralSharing: true,
    select: (search) => sandboxSearchSchema.parse(search),
  });
