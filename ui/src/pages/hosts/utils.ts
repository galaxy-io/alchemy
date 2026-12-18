import { match } from "ts-pattern";

import type { BarChartGroupDatum } from "@galaxy-io/dls/charts/BarChart";
import { formatDuration } from "@galaxy-io/dls/utils/format";

import {
  type Host,
  type HostImage,
  HostImageKind,
  type Instance,
  InstanceStatus,
} from "@/gen/functions/v1/host_pb";
import type { Timeseries } from "@/gen/metrics/v1/metrics_pb";
import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import { EVENT_WORKLOAD_FILTER_TO_KINDS_MAP } from "@/components/events/constants";
import { EventWorkloadFilter } from "@/components/events/types";
import { MetricGroup, type MetricSeries } from "@/components/metrics/types";
import {
  getMetricSeriesColor,
  mapTimeseriesToHostMetricSeries,
  mapTimeseriesToMetricPoints,
} from "@/components/metrics/utils";
import { isSandboxActive } from "@/components/sandboxes/utils";

import {
  HOSTS_CHART_ALL_LABEL,
  HOSTS_CHART_WORKLOADS_KEY,
  HOSTS_IMAGE_KIND_TO_NAME_MAP,
  HOSTS_PERCENT,
  HOSTS_RUNTIME_IMAGE_PATTERN,
  HOSTS_SLOT_KIND_TO_COLOR_MAP,
  HOSTS_SLOT_KIND_TO_NOUN_MAP,
  HOSTS_SLOT_KIND_TO_PLURAL_LABEL_MAP,
  HOSTS_SLOT_KINDS,
  HOSTS_UPTIME_HOURS,
  HOSTS_UPTIME_STEP_MS,
  HOSTS_UPTIME_UNITS,
  HOSTS_USAGE_WARNING_PERCENT,
} from "@/pages/hosts/constants";
import {
  HostsActivityFilter,
  HostsHealth,
  type HostsInstanceRow,
  HostsSlotKind,
  HostsUptimeState,
  type HostsWorkload,
  HostsWorkloadFilter,
} from "@/pages/hosts/types";

import { sumBy } from "@/utils/sum";

export const getHostsInstances = (host: Host, instances: Instance[]) =>
  instances.filter((instance) => instance.host === host.hostname);

export const getHostsPercent = (used: number, budget: number) =>
  budget > 0 ? (used / budget) * HOSTS_PERCENT : 0;

export const getHostsBusyMemory = (host: Host) =>
  Number(host.memoryMibCommitted - host.memoryMibIdle);

export const getHostsBusyVcpus = (host: Host) => Number(host.vcpusCommitted - host.vcpusIdle);

export const getHostsSlotCounts = (host: Host): Record<HostsSlotKind, number> => {
  const sandboxes = Math.min(host.sandboxes, host.slotsInUse);
  return {
    [HostsSlotKind.FUNCTION]: host.slotsInUse - sandboxes,
    [HostsSlotKind.SANDBOX]: sandboxes,
  };
};

export const formatHostsSlotCount = (kind: HostsSlotKind, count: number) => {
  const noun = HOSTS_SLOT_KIND_TO_NOUN_MAP[kind];
  return `${count} ${count === 1 ? noun.one : noun.other}`;
};

export const formatHostsUptime = (host: Host, now: number) => {
  const uptime = Math.max(0, now - Number(host.startedAt));
  return formatDuration(uptime - (uptime % HOSTS_UPTIME_STEP_MS), {
    maxUnits: HOSTS_UPTIME_UNITS,
  });
};

const getHostsUptimeState = ([samples = 0, starts = 0]: number[]) => {
  if (samples === 0) {
    return HostsUptimeState.DOWN;
  }
  if (starts > 1) {
    return HostsUptimeState.RESTARTED;
  }
  return HostsUptimeState.UP;
};

export const mapTimeseriesToHostsUptime = (series: Timeseries[]) =>
  new Map(
    series.map((entry) => [
      entry.key,
      entry.points.slice(-HOSTS_UPTIME_HOURS).map((point) => ({
        bucket: point.bucketStartMs.toString(),
        state: getHostsUptimeState(point.values),
      })),
    ]),
  );

const getHostsSeriesLabel = (hosts: Host[]) =>
  hosts.length === 1 && hosts[0] ? hosts[0].hostname : HOSTS_CHART_ALL_LABEL;

const sumValues = (values: number[]) => sumBy(values, (value) => value);

export const mapTimeseriesToHostsWorkloads = (
  group: MetricGroup,
  series: Timeseries[],
  counts: Record<HostsSlotKind, number>,
  hosts: Host[],
) => {
  const hostnames = hosts.map((host) => host.hostname);
  return (series[0]?.points ?? []).map(
    (point, index): BarChartGroupDatum<typeof HOSTS_CHART_WORKLOADS_KEY> => ({
      label: point.bucketStartMs.toString(),
      bars: [
        {
          metric: HOSTS_CHART_WORKLOADS_KEY,
          components:
            group === MetricGroup.TYPE
              ? HOSTS_SLOT_KINDS.map((kind, kindIndex) => ({
                  key: kind,
                  label: formatHostsSlotCount(kind, counts[kind]),
                  value: point.values[kindIndex] ?? 0,
                  color: HOSTS_SLOT_KIND_TO_COLOR_MAP[kind],
                }))
              : series.map((entry) => ({
                  key: entry.key || HOSTS_CHART_WORKLOADS_KEY,
                  label: entry.key || getHostsSeriesLabel(hosts),
                  value: sumValues(entry.points[index]?.values ?? []),
                  color: getMetricSeriesColor(hostnames.indexOf(entry.key)),
                })),
        },
      ],
    }),
  );
};

export const mapTimeseriesToHostsFleetSeries = (
  group: MetricGroup,
  series: Timeseries[],
  hosts: Host[],
): MetricSeries[] =>
  group === MetricGroup.HOST
    ? mapTimeseriesToHostMetricSeries(
        series,
        hosts.map((host) => host.hostname),
      )
    : [
        {
          key: HOSTS_CHART_ALL_LABEL,
          label: HOSTS_CHART_ALL_LABEL,
          points: mapTimeseriesToMetricPoints(series[0]),
        },
      ];

export const mapTimeseriesToHostSeries = (
  group: MetricGroup,
  series: Timeseries | undefined,
  host: Host,
): MetricSeries[] =>
  group === MetricGroup.TYPE
    ? HOSTS_SLOT_KINDS.map((kind, index) => ({
        key: kind,
        label: HOSTS_SLOT_KIND_TO_PLURAL_LABEL_MAP[kind],
        color: HOSTS_SLOT_KIND_TO_COLOR_MAP[kind],
        points: mapTimeseriesToMetricPoints(series, (values) => values[index] ?? 0),
      }))
    : [
        {
          key: host.hostname,
          label: host.hostname,
          points: mapTimeseriesToMetricPoints(series, sumValues),
        },
      ];

export const createHostsWorkloads = (
  instances: Instance[],
  sandboxes: Sandbox[],
): HostsWorkload[] =>
  [
    ...instances.map(
      (instance): HostsWorkload => ({
        kind: HostsSlotKind.FUNCTION,
        id: instance.id,
        vcpus: instance.vcpus,
        memoryMib: Number(instance.memoryMib),
        startedAt: instance.startedAt,
        instance,
      }),
    ),
    ...sandboxes.filter(isSandboxActive).map(
      (sandbox): HostsWorkload => ({
        kind: HostsSlotKind.SANDBOX,
        id: sandbox.id,
        vcpus: sandbox.resources?.vcpus ?? 0,
        memoryMib: Number(sandbox.resources?.memoryMib ?? 0),
        startedAt: sandbox.startedAt,
        sandbox,
      }),
    ),
  ].sort((a, b) => Number(b.startedAt - a.startedAt));

export const filterHostsWorkloads = (workloads: HostsWorkload[], filter: HostsWorkloadFilter) =>
  match(filter)
    .with(HostsWorkloadFilter.ALL, () => workloads)
    .with(HostsWorkloadFilter.FUNCTIONS, () =>
      workloads.filter(({ kind }) => kind === HostsSlotKind.FUNCTION),
    )
    .with(HostsWorkloadFilter.SANDBOXES, () =>
      workloads.filter(({ kind }) => kind === HostsSlotKind.SANDBOX),
    )
    .exhaustive();

export const filterHostsInstanceRows = (rows: HostsInstanceRow[], filter: HostsActivityFilter) =>
  match(filter)
    .with(HostsActivityFilter.ALL, () => rows)
    .with(HostsActivityFilter.RUNNING, () =>
      rows.filter(({ instance }) => instance.status === InstanceStatus.BUSY),
    )
    .with(HostsActivityFilter.IDLE, () =>
      rows.filter(({ instance }) => instance.status === InstanceStatus.READY),
    )
    .exhaustive();

export const formatHostsImageCount = (host: Host) =>
  `${host.rootfsCacheImages} ${host.rootfsCacheImages === 1 ? "image" : "images"}`;

export const isHostsImageUnused = (image: HostImage) =>
  image.usedBy.length === 0 && image.kind !== HostImageKind.BUILDER;

export const getHostsImageName = (image: HostImage) => {
  const runtime = HOSTS_RUNTIME_IMAGE_PATTERN.exec(image.image)?.[1];
  if (!runtime) return HOSTS_IMAGE_KIND_TO_NAME_MAP[image.kind];
  return image.kind === HostImageKind.FUNCTION ? `${runtime} runtime` : runtime;
};

export const getHostsFleetSlotCounts = (hosts: Host[]): Record<HostsSlotKind, number> => ({
  [HostsSlotKind.FUNCTION]: sumBy(
    hosts,
    (host) => getHostsSlotCounts(host)[HostsSlotKind.FUNCTION],
  ),
  [HostsSlotKind.SANDBOX]: sumBy(hosts, (host) => getHostsSlotCounts(host)[HostsSlotKind.SANDBOX]),
});

export const getHostsHealth = (host: Host) => {
  const memoryPercent = getHostsPercent(getHostsBusyMemory(host), Number(host.memoryMib));
  return memoryPercent >= HOSTS_USAGE_WARNING_PERCENT ? HostsHealth.DEGRADED : HostsHealth.HEALTHY;
};

export const getHostEventKinds = (workload: EventWorkloadFilter) =>
  workload === EventWorkloadFilter.ALL
    ? [
        ...EVENT_WORKLOAD_FILTER_TO_KINDS_MAP[EventWorkloadFilter.FUNCTIONS],
        ...EVENT_WORKLOAD_FILTER_TO_KINDS_MAP[EventWorkloadFilter.SANDBOXES],
        ...EVENT_WORKLOAD_FILTER_TO_KINDS_MAP[EventWorkloadFilter.HOST],
      ]
    : EVENT_WORKLOAD_FILTER_TO_KINDS_MAP[workload];
