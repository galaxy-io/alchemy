import { useMemo } from "react";

import type { Timeseries } from "@/gen/metrics/v1/metrics_pb";

import { MetricGroup } from "@/components/metrics/types";

import { useObservabilityFunctionsById } from "@/pages/functions/observability/hooks/useObservabilityFunctionsById";
import {
  getObservabilityActiveSeries,
  mapTimeseriesToObservabilitySeries,
} from "@/pages/functions/observability/utils";

import { useListHostsQuery } from "@/api/queries/hosts";

export const useObservabilitySeries = (group: MetricGroup, series: Timeseries[]) => {
  const active = useMemo(() => getObservabilityActiveSeries(group, series), [group, series]);
  const functionIds = useMemo(
    () => (group === MetricGroup.FUNCTION ? active.map(({ key }) => key) : []),
    [group, active],
  );
  const { functionsById, isLoading } = useObservabilityFunctionsById(functionIds);
  const { data: hostsData } = useListHostsQuery();

  return {
    series: mapTimeseriesToObservabilitySeries(group, active, {
      functionsById,
      hostnames: (hostsData?.hosts ?? []).map((host) => host.hostname),
    }),
    isLoading,
  };
};
