import { t } from "@galaxy-io/dls/theme/tokens/t";

import { Network } from "@/gen/functions/v1/common_pb";
import { Metric } from "@/gen/metrics/v1/metrics_pb";
import { SandboxStatus } from "@/gen/sandboxes/v1/sandboxes_pb";

import { SandboxPageLifecycleState, type SandboxTerminalEmptyLine } from "@/pages/sandboxes/types";

export const SANDBOX_PAGE_STORAGE_KEY = "alchemy:sandbox-panels";
export const SANDBOX_PAGE_PANEL_DEFAULT_WIDTH = 440;
export const SANDBOX_PAGE_PANEL_MIN_WIDTH = 420;
export const SANDBOX_PAGE_PANEL_MAX_WIDTH = 560;
export const SANDBOX_PAGE_LIFECYCLE_MIN_HEIGHT = `calc(${t.size.control.small} + 2 * ${t.space[8]})`;
export const SANDBOX_UPTIME_TICK_INTERVAL = 1000;

export const SANDBOX_NETWORK_TO_LABEL_MAP: Record<Network, string> = {
  [Network.UNSPECIFIED]: "None",
  [Network.NONE]: "None",
  [Network.EGRESS]: "Internet",
};

export const SANDBOX_NETWORKS = [Network.NONE, Network.EGRESS];

export const SANDBOXES_TOTALS_METRICS = [
  Metric.SANDBOX_COUNT,
  Metric.SANDBOX_VCPUS,
  Metric.SANDBOX_MEMORY_MIB,
  Metric.SANDBOX_DISK_MIB,
];

export const SANDBOX_STATUS_TO_LIFECYCLE_STATE_MAP: Record<
  SandboxStatus,
  SandboxPageLifecycleState
> = {
  [SandboxStatus.UNSPECIFIED]: SandboxPageLifecycleState.PENDING,
  [SandboxStatus.STARTING]: SandboxPageLifecycleState.PENDING,
  [SandboxStatus.RUNNING]: SandboxPageLifecycleState.RUNNING,
  [SandboxStatus.STOPPED]: SandboxPageLifecycleState.STOPPED,
  [SandboxStatus.FAILED]: SandboxPageLifecycleState.ENDED,
  [SandboxStatus.LOST]: SandboxPageLifecycleState.ENDED,
};

export const SANDBOX_USAGE_CHART_MIN_HEIGHT = 64;

export const SANDBOX_USAGE_CHART_INSET = { top: 0, right: 0, bottom: 0, left: 0 };
export const SANDBOX_USAGE_CHART_AXIS_HEIGHT = 15;

export const SANDBOX_METRICS_SERIES_KEY = "value";

export const SANDBOX_TERMINAL_EMPTY_WIDTH = 360;

export const SANDBOX_TERMINAL_EMPTY_BAR_HEIGHT = 8;

export const SANDBOX_TERMINAL_EMPTY_CURSOR_WIDTH = 7;

export const SANDBOX_TERMINAL_EMPTY_CURSOR_HEIGHT = 14;

export const SANDBOX_TERMINAL_EMPTY_BLINK_DURATION = "1.2s";

export const SANDBOX_TERMINAL_EMPTY_LINES: SandboxTerminalEmptyLine[] = [
  { id: "command", isPrompt: true, width: 96 },
  { id: "output-1", isPrompt: false, width: 228 },
  { id: "output-2", isPrompt: false, width: 172 },
  { id: "output-3", isPrompt: false, width: 204 },
];

export const SANDBOX_MIB_BYTES = 1024 * 1024;

export const SANDBOX_USAGE_FIRST_SAMPLE_WINDOW = 60 * 1000;
