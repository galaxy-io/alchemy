import { match } from "ts-pattern";

import { MetricGranularity, type Timeseries } from "@/gen/metrics/v1/metrics_pb";
import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import { SANDBOX_ID_PREFIX_LENGTH } from "@/pages/sandboxes/constants";

export const getSandboxLabel = (sandbox: Sandbox) =>
  sandbox.name || sandbox.id.slice(0, SANDBOX_ID_PREFIX_LENGTH);

export const formatSandboxImage = (image: Sandbox["image"]) => {
  const [reference = image] = image.split("@");
  return reference.slice(reference.lastIndexOf("/") + 1);
};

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
      () => (bucket: string) =>
        new Date(Number(bucket)).toLocaleDateString([], { weekday: "short" }),
    )
    .otherwise(
      () => (bucket: string) =>
        new Date(Number(bucket)).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
    );

export const formatSandboxDuration = (millis: number) => {
  const seconds = Math.max(0, Math.floor(millis / 1000));
  return [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
};
