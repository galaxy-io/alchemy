import { MetricGranularity } from "@/gen/metrics/v1/metrics_pb";

import {
  INVOCATIONS_DAY_MS,
  INVOCATIONS_HOUR_MS,
  INVOCATIONS_MINUTE_MS,
} from "@/components/invocations/constants";
import { MetricGroup } from "@/components/metrics/types";

import { ObservabilityTrafficFill } from "@/pages/functions/observability/types";

export const OBSERVABILITY_DEFAULT_TRAFFIC_FILL: ObservabilityTrafficFill =
  ObservabilityTrafficFill.FAILURES;
export const OBSERVABILITY_DEFAULT_INVOCATIONS_GROUP: MetricGroup = MetricGroup.STATUS;
export const OBSERVABILITY_DEFAULT_LATENCY_GROUP: MetricGroup = MetricGroup.START_KIND;

export const OBSERVABILITY_INVOCATIONS_GROUPS = [MetricGroup.STATUS, MetricGroup.FUNCTION];
export const OBSERVABILITY_SERIES_GROUPS = [
  MetricGroup.START_KIND,
  MetricGroup.FUNCTION,
  MetricGroup.HOST,
];

export const OBSERVABILITY_ALL_LABEL = "All functions";
export const OBSERVABILITY_HOST_SELECT_WIDTH = 140;
export const OBSERVABILITY_CHART_HEIGHT = 214;

export const OBSERVABILITY_GRANULARITY_TO_DURATION_MS_MAP: Record<MetricGranularity, number> = {
  [MetricGranularity.UNSPECIFIED]: INVOCATIONS_HOUR_MS,
  [MetricGranularity.MINUTE]: INVOCATIONS_MINUTE_MS,
  [MetricGranularity.HOUR]: INVOCATIONS_HOUR_MS,
  [MetricGranularity.DAY]: INVOCATIONS_DAY_MS,
};
