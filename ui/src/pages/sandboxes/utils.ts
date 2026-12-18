import { match } from "ts-pattern";

import { formatDate, formatDuration } from "@galaxy-io/dls/utils/format";

import { MetricGranularity, type Timeseries } from "@/gen/metrics/v1/metrics_pb";

export const mapTimeseriesToSandboxMetrics = (series: Timeseries[]) =>
  (series[0]?.points ?? []).flatMap((point) => {
    const [cpuUsage = 0, memoryUsed = 0, memoryTotal = 0, diskUsed = 0, diskTotal = 0] =
      point.values;
    if (memoryTotal === 0) return [];
    return [
      {
        bucket: String(point.bucketStartMs),
        cpuUsage,
        memoryUsed,
        memoryTotal,
        diskUsed,
        diskTotal,
      },
    ];
  });

export const getSandboxMetricsLabelFormatter = (granularity: MetricGranularity) =>
  match(granularity)
    .with(
      MetricGranularity.DAY,
      () => (bucket: string) => formatDate(Number(bucket), { style: "weekday" }),
    )
    .otherwise(() => (bucket: string) => formatDate(Number(bucket), { style: "time" }));

export const formatSandboxDuration = (millis: number) =>
  formatDuration(Math.max(0, millis), { style: "clock" });
