import { create } from "@bufbuild/protobuf";

import { Metric, QueryAggregateRequestSchema } from "@/gen/metrics/v1/metrics_pb";

import { INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP } from "@/components/invocations/constants";

import { useObservabilityBucketStart } from "@/pages/functions/observability/hooks/useObservabilityBucketStart";
import {
  createObservabilityFilters,
  createTimeframeSince,
} from "@/pages/functions/observability/utils";

import { useObservabilitySearch } from "@/module/hooks";

import { useQueryAggregateQuery } from "@/api/queries/metrics";

const OBSERVABILITY_TOTALS_METRICS = [
  Metric.INVOCATION_COUNT,
  Metric.INVOCATION_TOTAL_DURATION_P50,
  Metric.INVOCATION_TOTAL_DURATION_P95,
];

export const useObservabilityTotals = () => {
  const { timeframe, host } = useObservabilitySearch();
  const { granularity } = INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP[timeframe];
  const bucketStartMs = useObservabilityBucketStart(granularity);
  const { data } = useQueryAggregateQuery({
    input: create(QueryAggregateRequestSchema, {
      metrics: OBSERVABILITY_TOTALS_METRICS,
      filters: createObservabilityFilters(host),
      sinceMs: createTimeframeSince(timeframe, bucketStartMs),
    }),
    options: { placeholderData: (previous) => previous },
  });
  const [count = 0, p50Ms, p95Ms] = data?.rows[0]?.values ?? [];

  return {
    count,
    p50Ms: count ? p50Ms : undefined,
    p95Ms: count ? p95Ms : undefined,
  };
};
