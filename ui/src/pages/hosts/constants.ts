import { SquareVariant } from "@galaxy-io/dls/shapes/Square";
import type { PaletteColor } from "@galaxy-io/dls/theme/tokens/types";

import type { EventKind } from "@/gen/functions/v1/events_pb";
import { HostDemand, HostImageKind, InstanceStatus } from "@/gen/functions/v1/host_pb";
import { Metric } from "@/gen/metrics/v1/metrics_pb";

import { HOST_EVENT_KINDS, SANDBOX_EVENT_KINDS } from "@/components/events/constants";
import { MetricGroup } from "@/components/metrics/types";

import {
  HostsActivityFilter,
  type HostsEmptyCard,
  type HostsEmptyCardRow,
  type HostsEmptyCopy,
  HostsEmptyGraphicState,
  HostsHealth,
  HostsSlotKind,
  HostsUptimeState,
  HostsWorkloadFilter,
} from "@/pages/hosts/types";

import type { StatusTone } from "@/types";

const HOSTS_CARD_MIN_WIDTH = 320;
const HOSTS_CARDS_PER_VIEW = 3;
export const HOSTS_CARD_GAP = 12;
export const HOSTS_CARD_WIDTH = `max(${HOSTS_CARD_MIN_WIDTH}px, calc((100% - ${HOSTS_CARD_GAP * (HOSTS_CARDS_PER_VIEW - 1)}px) / ${HOSTS_CARDS_PER_VIEW}))`;
export const HOSTS_CARD_FOOTER_COLUMNS = "repeat(2, minmax(0, 1fr))";
export const HOSTS_SLOT_HEIGHT = 20;
export const HOSTS_PERCENT = 100;
export const HOSTS_UPTIME_UNITS = 2;
export const HOSTS_UPTIME_STEP_MS = 1000;
export const HOSTS_USAGE_WARNING_PERCENT = 80;
export const HOSTS_CHART_HEIGHT = 120;
export const HOSTS_CHART_ALL_LABEL = "All hosts";
export const HOSTS_CHART_WORKLOADS_KEY = "workloads";
export const HOSTS_UPTIME_HOURS = 24;
export const HOSTS_STRIP_HEIGHT = 14;
export const HOST_CHART_HEIGHT = 160;
export const HOSTS_DEFAULT_VCPU_GROUP: MetricGroup = MetricGroup.HOST;
export const HOSTS_DEFAULT_MEMORY_GROUP: MetricGroup = MetricGroup.NONE;
export const HOSTS_DEFAULT_WORKLOADS_GROUP: MetricGroup = MetricGroup.TYPE;
export const HOST_DEFAULT_VCPU_GROUP: MetricGroup = MetricGroup.TYPE;
export const HOST_DEFAULT_MEMORY_GROUP: MetricGroup = MetricGroup.NONE;
export const HOST_DEFAULT_SLOTS_GROUP: MetricGroup = MetricGroup.TYPE;
export const HOST_DEFAULT_WORKLOAD_FILTER: HostsWorkloadFilter = HostsWorkloadFilter.ALL;
export const HOST_DEFAULT_ACTIVITY_FILTER: HostsActivityFilter = HostsActivityFilter.ALL;

export const HOSTS_HOST_GROUPS = [MetricGroup.HOST];
export const HOSTS_WORKLOADS_GROUPS = [MetricGroup.TYPE, MetricGroup.HOST];
export const HOST_TYPE_GROUPS = [MetricGroup.TYPE];

export const HOSTS_SLOT_METRICS = [Metric.HOST_FUNCTION_SLOTS, Metric.HOST_SANDBOX_SLOTS];

export const HOSTS_UPTIME_METRICS = [Metric.HOST_SAMPLES, Metric.HOST_STARTS];

export const HOSTS_UPTIME_STATE_TO_LABEL_MAP: Record<HostsUptimeState, string> = {
  [HostsUptimeState.UP]: "Up",
  [HostsUptimeState.RESTARTED]: "Restarted",
  [HostsUptimeState.DOWN]: "No heartbeat",
};

export const HOSTS_HEALTH_TO_LABEL_MAP: Record<HostsHealth, string> = {
  [HostsHealth.HEALTHY]: "Healthy",
  [HostsHealth.DEGRADED]: "Degraded",
};

export const HOSTS_HEALTH_TO_TONE_MAP: Record<HostsHealth, StatusTone> = {
  [HostsHealth.HEALTHY]: { color: "success" },
  [HostsHealth.DEGRADED]: { color: "warning" },
};

export const HOSTS_SLOT_KINDS: HostsSlotKind[] = [HostsSlotKind.FUNCTION, HostsSlotKind.SANDBOX];

export const HOSTS_SLOT_KIND_TO_COLOR_MAP: Record<HostsSlotKind, PaletteColor> = {
  [HostsSlotKind.FUNCTION]: "sky",
  [HostsSlotKind.SANDBOX]: "fuchsia",
};

export const HOSTS_SLOT_KIND_TO_LABEL_MAP: Record<HostsSlotKind, string> = {
  [HostsSlotKind.FUNCTION]: "Function",
  [HostsSlotKind.SANDBOX]: "Sandbox",
};

export const HOSTS_SLOT_KIND_TO_PLURAL_LABEL_MAP: Record<HostsSlotKind, string> = {
  [HostsSlotKind.FUNCTION]: "Functions",
  [HostsSlotKind.SANDBOX]: "Sandboxes",
};

export const HOSTS_HEALTH_TO_REASON_MAP: Record<HostsHealth, string | undefined> = {
  [HostsHealth.HEALTHY]: undefined,
  [HostsHealth.DEGRADED]: `Memory above ${HOSTS_USAGE_WARNING_PERCENT}%`,
};

export const HOSTS_IMAGE_KIND_TO_TONE_MAP: Record<HostImageKind, StatusTone> = {
  [HostImageKind.UNSPECIFIED]: { variant: SquareVariant.TERTIARY },
  [HostImageKind.FUNCTION]: { color: "sky" },
  [HostImageKind.SANDBOX]: { color: "fuchsia" },
  [HostImageKind.BUILDER]: { variant: SquareVariant.TERTIARY },
};

export const HOSTS_IMAGE_KIND_TO_NAME_MAP: Record<HostImageKind, string> = {
  [HostImageKind.UNSPECIFIED]: "Other image",
  [HostImageKind.FUNCTION]: "Function image",
  [HostImageKind.SANDBOX]: "Sandbox image",
  [HostImageKind.BUILDER]: "Image builder",
};

export const HOSTS_RUNTIME_IMAGE_PATTERN = /\/runtime\/([^/:@]+)/;

export const HOSTS_SLOT_KIND_TO_NOUN_MAP: Record<HostsSlotKind, { one: string; other: string }> = {
  [HostsSlotKind.FUNCTION]: { one: "function", other: "functions" },
  [HostsSlotKind.SANDBOX]: { one: "sandbox", other: "sandboxes" },
};

export const HOSTS_INSTANCE_STATUS_TO_LABEL_MAP: Record<InstanceStatus, string> = {
  [InstanceStatus.UNSPECIFIED]: "Unknown",
  [InstanceStatus.BOOTING]: "Booting",
  [InstanceStatus.READY]: "Idle",
  [InstanceStatus.BUSY]: "Running",
  [InstanceStatus.RELEASING]: "Releasing",
};

export const HOSTS_INSTANCE_STATUS_TO_TONE_MAP: Record<InstanceStatus, StatusTone> = {
  [InstanceStatus.UNSPECIFIED]: { variant: SquareVariant.TERTIARY },
  [InstanceStatus.BOOTING]: { color: "yellow" },
  [InstanceStatus.READY]: { variant: SquareVariant.TERTIARY },
  [InstanceStatus.BUSY]: { color: "blue" },
  [InstanceStatus.RELEASING]: { variant: SquareVariant.TERTIARY },
};

export const HOSTS_EVENTS_PREVIEW_COUNT = 5;

export const HOSTS_EVENT_KINDS: EventKind[] = [...SANDBOX_EVENT_KINDS, ...HOST_EVENT_KINDS];

export const HOSTS_DEMAND_TO_EMPTY_COPY_MAP: Record<HostDemand, HostsEmptyCopy> = {
  [HostDemand.UNSPECIFIED]: {
    header: "No hosts",
    description: "Hosts appear after their first heartbeat",
  },
  [HostDemand.IDLE]: {
    header: "No hosts are running",
    description: "Run a function or sandbox to start one",
  },
  [HostDemand.WAITING]: {
    header: "Starting a host",
    description: "This can take a few minutes",
  },
};

export const HOSTS_DEMAND_TO_EMPTY_GRAPHIC_STATE_MAP: Record<HostDemand, HostsEmptyGraphicState> = {
  [HostDemand.UNSPECIFIED]: HostsEmptyGraphicState.BLANK,
  [HostDemand.IDLE]: HostsEmptyGraphicState.STOPPED,
  [HostDemand.WAITING]: HostsEmptyGraphicState.STARTING,
};

export const HOSTS_EMPTY_ACTIONS_DIVIDER_HEIGHT = 56;
export const HOSTS_EMPTY_CARD_COLUMNS = "repeat(3, minmax(0, 1fr))";
export const HOSTS_EMPTY_CARD_HEADER_HEIGHT = 36;
export const HOSTS_EMPTY_STARTING_CARD_WIDTH = 240;
export const HOSTS_EMPTY_STARTING_CARD_LABEL_WIDTH = 52;
export const HOSTS_EMPTY_PULSING_SLOTS = 6;
export const HOSTS_EMPTY_PULSE_DURATION_MS = 1600;
export const HOSTS_EMPTY_PULSE_STEP_MS = 100;
export const HOSTS_EMPTY_STOPPED_LABEL = "Stopped";

const HOSTS_EMPTY_CARD_SLOT_COUNT = 12;
export const HOSTS_EMPTY_CARD_SLOTS = Array.from(
  { length: HOSTS_EMPTY_CARD_SLOT_COUNT },
  (_, index) => index,
);

export const HOSTS_EMPTY_CARD_ROWS: HostsEmptyCardRow[] = [
  { id: "vcpu", labelWidth: 28, valueWidth: 40 },
  { id: "memory", labelWidth: 40, valueWidth: 28 },
];

export const HOSTS_EMPTY_CARDS: HostsEmptyCard[] = [
  { name: "host-1", labelWidth: 52, statusWidth: 36 },
  { name: "host-2", labelWidth: 44, statusWidth: 36 },
  { name: "host-3", labelWidth: 60, statusWidth: 36 },
];
