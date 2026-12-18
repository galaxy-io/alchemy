import { create } from "@bufbuild/protobuf";
import { match } from "ts-pattern";

import type { Function as AlchemyFunction } from "@/gen/functions/v1/functions_pb";
import type { Host } from "@/gen/functions/v1/host_pb";
import {
  type Metric,
  MetricDimension,
  type MetricFilter,
  MetricFilterSchema,
  MetricGranularity,
  type QueryTimeseriesRequest,
  QueryTimeseriesRequestSchema,
  type Timeseries,
} from "@/gen/metrics/v1/metrics_pb";

import {
  INVOCATION_SETTLED_STATUSES,
  INVOCATION_STATUS_TO_WIRE_TOKEN_MAP,
  INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP,
  START_KIND_TO_HUE_MAP,
  START_KIND_TO_LABEL_MAP,
} from "@/components/invocations/constants";
import type { InvocationsTimeframe } from "@/components/invocations/types";
import { mapWireTokenToStartKind } from "@/components/invocations/utils";
import { MetricGroup, type MetricSeries } from "@/components/metrics/types";
import { getMetricSeriesColor, mapTimeseriesToMetricPoints } from "@/components/metrics/utils";

import {
  OBSERVABILITY_ALL_LABEL,
  OBSERVABILITY_GRANULARITY_TO_DURATION_MS_MAP,
} from "@/pages/functions/observability/constants";

import { createHostMetricFilters } from "@/api/queries/metrics";

export const getBucketStart = (granularity: MetricGranularity, date: Date) =>
  match(granularity)
    .with(
      MetricGranularity.DAY,
      () => new Date(date.getFullYear(), date.getMonth(), date.getDate()),
    )
    .with(
      MetricGranularity.MINUTE,
      () =>
        new Date(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
          date.getHours(),
          date.getMinutes(),
        ),
    )
    .otherwise(
      () => new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()),
    );

export const getNextBucketStart = (granularity: MetricGranularity, start: Date) =>
  match(granularity)
    .with(MetricGranularity.DAY, () =>
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1).getTime(),
    )
    .otherwise(() => start.getTime() + OBSERVABILITY_GRANULARITY_TO_DURATION_MS_MAP[granularity]);

export const createWindowSince = (
  granularity: MetricGranularity,
  durationMs: number,
  bucketStartMs: number,
) => BigInt(bucketStartMs + OBSERVABILITY_GRANULARITY_TO_DURATION_MS_MAP[granularity] - durationMs);

export const createTimeframeSince = (timeframe: InvocationsTimeframe, bucketStartMs: number) => {
  const { granularity, durationMs } = INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP[timeframe];
  return createWindowSince(granularity, durationMs, bucketStartMs);
};

export const createObservabilityTimeseriesInput = (
  timeframe: InvocationsTimeframe,
  bucketStartMs: number,
  init: { metrics: Metric[]; groupBy?: MetricDimension; filters?: MetricFilter[] },
): QueryTimeseriesRequest =>
  create(QueryTimeseriesRequestSchema, {
    ...init,
    sinceMs: createTimeframeSince(timeframe, bucketStartMs),
    granularity: INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP[timeframe].granularity,
    tzOffsetMinutes: -new Date(bucketStartMs).getTimezoneOffset(),
  });

export const createObservabilityFilters = (host: Host["hostname"] | undefined): MetricFilter[] => [
  create(MetricFilterSchema, {
    dimension: MetricDimension.STATUS,
    values: INVOCATION_SETTLED_STATUSES.map(
      (status) => INVOCATION_STATUS_TO_WIRE_TOKEN_MAP[status],
    ),
  }),
  ...createHostMetricFilters(host),
];

const readObservabilityValue = ([count = 0, value]: number[]) => (count ? (value ?? null) : null);

export const getObservabilityActiveSeries = (group: MetricGroup, series: Timeseries[]) =>
  group === MetricGroup.NONE
    ? series
    : series.filter(({ key, points }) => key !== "" && points.some(({ values }) => values[0]));

export const mapTimeseriesToObservabilitySeries = (
  group: MetricGroup,
  series: Timeseries[],
  {
    functionsById,
    hostnames,
  }: {
    functionsById: Map<AlchemyFunction["id"], AlchemyFunction>;
    hostnames: Host["hostname"][];
  },
): MetricSeries[] =>
  series.map((entry, index) => ({
    key: entry.key || OBSERVABILITY_ALL_LABEL,
    points: mapTimeseriesToMetricPoints(entry, readObservabilityValue),
    ...match(group)
      .with(MetricGroup.START_KIND, () => {
        const startKind = mapWireTokenToStartKind(entry.key);
        return {
          label: START_KIND_TO_LABEL_MAP[startKind],
          color: START_KIND_TO_HUE_MAP[startKind],
        };
      })
      .with(MetricGroup.FUNCTION, () => ({
        label: functionsById.get(entry.key)?.name ?? entry.key,
        color: getMetricSeriesColor(index),
      }))
      .with(MetricGroup.HOST, () => ({
        label: entry.key,
        color: getMetricSeriesColor(hostnames.indexOf(entry.key)),
      }))
      .otherwise(() => ({ label: OBSERVABILITY_ALL_LABEL })),
  }));
