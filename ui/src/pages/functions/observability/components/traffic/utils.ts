import { create } from "@bufbuild/protobuf";
import { match } from "ts-pattern";

import type { HeatmapCellDatum } from "@galaxy-io/dls/charts/Heatmap";

import { InvocationStatus, StartKind } from "@/gen/functions/v1/invocations_pb";
import {
  Metric,
  MetricDimension,
  type MetricFilter,
  MetricFilterSchema,
  QueryTimeseriesRequestSchema,
  type Timeseries,
} from "@/gen/metrics/v1/metrics_pb";

import {
  INVOCATION_STATUS_TO_WIRE_TOKEN_MAP,
  START_KIND_TO_WIRE_TOKEN_MAP,
} from "@/components/invocations/constants";
import { formatMetricHour } from "@/components/metrics/utils";

import {
  OBSERVABILITY_TRAFFIC_DAYS,
  OBSERVABILITY_TRAFFIC_DURATION_MS,
  OBSERVABILITY_TRAFFIC_GRANULARITY,
  OBSERVABILITY_TRAFFIC_HOURS,
} from "@/pages/functions/observability/components/traffic/constants";
import { ObservabilityTrafficFill } from "@/pages/functions/observability/types";
import { createWindowSince } from "@/pages/functions/observability/utils";

import { createHostMetricFilters } from "@/api/queries/metrics";

const OBSERVABILITY_TRAFFIC_HOUR_LABEL_PATTERN = /^\d+$/;

const getWeekdayIndex = (unixMillis: number) => (new Date(unixMillis).getDay() + 6) % 7;

const createObservabilityTrafficFillFilters = (fill: ObservabilityTrafficFill): MetricFilter[] =>
  match(fill)
    .with(ObservabilityTrafficFill.VOLUME, () => [])
    .with(ObservabilityTrafficFill.FAILURES, () => [
      create(MetricFilterSchema, {
        dimension: MetricDimension.STATUS,
        values: [
          INVOCATION_STATUS_TO_WIRE_TOKEN_MAP[InvocationStatus.FAILED],
          INVOCATION_STATUS_TO_WIRE_TOKEN_MAP[InvocationStatus.ERRORED],
        ],
      }),
    ])
    .with(ObservabilityTrafficFill.COLD, () => [
      create(MetricFilterSchema, {
        dimension: MetricDimension.START_KIND,
        values: [START_KIND_TO_WIRE_TOKEN_MAP[StartKind.COLD_BOOT]],
      }),
    ])
    .exhaustive();

export const createObservabilityTrafficInput = (
  bucketStartMs: number,
  fill: ObservabilityTrafficFill,
  host: string | undefined,
) =>
  create(QueryTimeseriesRequestSchema, {
    metrics: [Metric.INVOCATION_COUNT],
    filters: [...createObservabilityTrafficFillFilters(fill), ...createHostMetricFilters(host)],
    granularity: OBSERVABILITY_TRAFFIC_GRANULARITY,
    sinceMs: createWindowSince(
      OBSERVABILITY_TRAFFIC_GRANULARITY,
      OBSERVABILITY_TRAFFIC_DURATION_MS,
      bucketStartMs,
    ),
    tzOffsetMinutes: -new Date(bucketStartMs).getTimezoneOffset(),
  });

export const createObservabilityTrafficCells = (series: Timeseries[]) => {
  const counts = new Map<string, number>();
  let total = 0;
  for (const point of series.flatMap(({ points }) => points)) {
    const value = point.values[0] ?? 0;
    if (!value) continue;
    const startMs = Number(point.bucketStartMs);
    const key = `${getWeekdayIndex(startMs)}:${new Date(startMs).getHours()}`;
    counts.set(key, (counts.get(key) ?? 0) + value);
    total += value;
  }
  const cells = OBSERVABILITY_TRAFFIC_DAYS.flatMap((day, dayIndex) =>
    OBSERVABILITY_TRAFFIC_HOURS.map(
      (hour): HeatmapCellDatum => ({
        row: day,
        column: hour,
        value: counts.get(`${dayIndex}:${hour}`) ?? null,
      }),
    ),
  );
  return { cells, total };
};

export const formatObservabilityTrafficLabel = (label: string) =>
  OBSERVABILITY_TRAFFIC_HOUR_LABEL_PATTERN.test(label)
    ? formatMetricHour(new Date().setHours(Number(label), 0, 0, 0))
    : label;
