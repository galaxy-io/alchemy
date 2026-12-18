import type { Metric } from "@/gen/metrics/v1/metrics_pb";

import { INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP } from "@/components/invocations/constants";
import { METRIC_GROUP_TO_DIMENSION_MAP } from "@/components/metrics/constants";
import type { MetricGroup } from "@/components/metrics/types";
import { getMetricBucketLabelFormatter } from "@/components/metrics/utils";

import { useObservabilityBucketStart } from "@/pages/functions/observability/hooks/useObservabilityBucketStart";
import {
  createObservabilityFilters,
  createObservabilityTimeseriesInput,
} from "@/pages/functions/observability/utils";

import { useObservabilitySearch } from "@/module/hooks";

import { useQueryTimeseriesQuery } from "@/api/queries/metrics";

export const useObservabilityTimeseries = (metrics: Metric[], group: MetricGroup) => {
  const { timeframe, host } = useObservabilitySearch();
  const { granularity } = INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP[timeframe];
  const bucketStartMs = useObservabilityBucketStart(granularity);
  const { data, isLoading } = useQueryTimeseriesQuery({
    input: createObservabilityTimeseriesInput(timeframe, bucketStartMs, {
      metrics,
      groupBy: METRIC_GROUP_TO_DIMENSION_MAP[group],
      filters: createObservabilityFilters(host),
    }),
    options: { placeholderData: (previous) => previous },
  });

  return {
    series: data?.series ?? [],
    isLoading,
    labelFormatter: getMetricBucketLabelFormatter(granularity),
  };
};
