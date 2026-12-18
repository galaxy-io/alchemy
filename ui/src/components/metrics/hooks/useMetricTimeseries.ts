import type { Metric, MetricFilter } from "@/gen/metrics/v1/metrics_pb";

import { INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP } from "@/components/invocations/constants";
import { useInvocationsTimeframeSince } from "@/components/invocations/hooks/useInvocationsTimeframeSince";
import type { InvocationsTimeframe } from "@/components/invocations/types";
import { METRIC_GROUP_TO_DIMENSION_MAP } from "@/components/metrics/constants";
import { MetricGroup } from "@/components/metrics/types";
import { getMetricBucketLabelFormatter } from "@/components/metrics/utils";

import { createMetricsTimeseriesInput, useQueryTimeseriesQuery } from "@/api/queries/metrics";

interface UseMetricTimeseriesInput {
  timeframe: InvocationsTimeframe;
  metrics: Metric[];
  group?: MetricGroup;
  filters?: MetricFilter[];
}

export const useMetricTimeseries = ({
  timeframe,
  metrics,
  group = MetricGroup.NONE,
  filters,
}: UseMetricTimeseriesInput) => {
  const sinceMs = useInvocationsTimeframeSince(timeframe);
  const { granularity } = INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP[timeframe];
  const { data, isLoading } = useQueryTimeseriesQuery({
    input: createMetricsTimeseriesInput({
      metrics,
      groupBy: METRIC_GROUP_TO_DIMENSION_MAP[group],
      filters,
      sinceMs,
      granularity,
    }),
    options: { placeholderData: (previous) => previous },
  });

  return {
    series: data?.series ?? [],
    isLoading,
    labelFormatter: getMetricBucketLabelFormatter(granularity),
  };
};
