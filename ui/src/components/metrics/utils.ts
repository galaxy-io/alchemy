import { match } from "ts-pattern";

import { formatDate } from "@galaxy-io/dls/utils/format";

import { MetricGranularity, type Timeseries } from "@/gen/metrics/v1/metrics_pb";

import { METRIC_SERIES_COLORS } from "@/components/metrics/constants";
import type { MetricSeries } from "@/components/metrics/types";

const METRIC_HOUR_FORMAT = new Intl.DateTimeFormat(undefined, { hour: "numeric" });

export const formatMetricHour = (unixMillis: number) => METRIC_HOUR_FORMAT.format(unixMillis);

export const getMetricSeriesColor = (index: number) =>
  METRIC_SERIES_COLORS[Math.max(0, index) % METRIC_SERIES_COLORS.length];

export const getMetricBucketLabelFormatter = (granularity: MetricGranularity) =>
  match(granularity)
    .with(
      MetricGranularity.DAY,
      () => (bucket: string) => formatDate(Number(bucket), { style: "weekday" }),
    )
    .with(
      MetricGranularity.MINUTE,
      () => (bucket: string) => formatDate(Number(bucket), { style: "time" }),
    )
    .otherwise(() => (bucket: string) => formatMetricHour(Number(bucket)));

export const mapTimeseriesToMetricPoints = (
  series: Timeseries | undefined,
  read: (values: number[]) => number | null = (values) => values[0] ?? 0,
): MetricSeries["points"] =>
  (series?.points ?? []).map((point) => ({
    x: point.bucketStartMs.toString(),
    y: read(point.values),
  }));

export const mapTimeseriesToHostMetricSeries = (
  series: Timeseries[],
  hostnames: string[],
): MetricSeries[] =>
  series.map((entry) => ({
    key: entry.key,
    label: entry.key,
    color: getMetricSeriesColor(hostnames.indexOf(entry.key)),
    points: mapTimeseriesToMetricPoints(entry),
  }));

export const createMetricValueDomain = (series: MetricSeries[], max = 0) => {
  const peak = Math.max(max, ...series.flatMap(({ points }) => points.map(({ y }) => y ?? 0)));
  return max > 0 ? { min: 0, max: peak } : { min: 0 };
};
