import { SquareVariant } from "@galaxy-io/dls/shapes/Square";

import { SandboxStatus } from "@/gen/sandboxes/v1/sandboxes_pb";

import { MetricGroup } from "@/components/metrics/types";
import type { SandboxTerminalEmptyLine } from "@/components/sandboxes/types";

import type { StatusTone } from "@/types";

export const SANDBOX_ID_PREFIX_LENGTH = 8;
export const SANDBOX_IDLE_STOP_NEVER_LABEL = "Never";

export const SANDBOX_STATUS_TO_LABEL_MAP: Record<SandboxStatus, string> = {
  [SandboxStatus.UNSPECIFIED]: "Unknown",
  [SandboxStatus.STARTING]: "Starting",
  [SandboxStatus.RUNNING]: "Running",
  [SandboxStatus.STOPPED]: "Stopped",
  [SandboxStatus.FAILED]: "Failed",
  [SandboxStatus.LOST]: "Lost",
};

export const SANDBOX_STATUS_TO_TONE_MAP: Record<SandboxStatus, StatusTone> = {
  [SandboxStatus.UNSPECIFIED]: { variant: SquareVariant.TERTIARY },
  [SandboxStatus.STARTING]: { color: "yellow" },
  [SandboxStatus.RUNNING]: { color: "success" },
  [SandboxStatus.STOPPED]: { variant: SquareVariant.TERTIARY },
  [SandboxStatus.FAILED]: { color: "error" },
  [SandboxStatus.LOST]: { color: "error" },
};

export const SANDBOX_ACTIVE_STATUSES = new Set<SandboxStatus>([
  SandboxStatus.STARTING,
  SandboxStatus.RUNNING,
]);

export const SANDBOX_RUNTIME_IMAGE_PATH = "/alchemy/runtime/";

export const SANDBOXES_DEFAULT_METRIC_GROUP: MetricGroup = MetricGroup.NONE;
export const SANDBOXES_DEFAULT_VCPU_GROUP: MetricGroup = MetricGroup.HOST;

export const SANDBOX_STARTABLE_STATUSES = new Set<SandboxStatus>([
  SandboxStatus.STOPPED,
  SandboxStatus.FAILED,
]);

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
