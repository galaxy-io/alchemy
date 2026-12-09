import { BeaconVariant } from "@galaxy-io/dls/beacons/Beacon";
import { ChipVariant } from "@galaxy-io/dls/chips/Chip";
import type { RoleColor } from "@galaxy-io/dls/theme/tokens/types";

import { Network } from "@/gen/functions/v1/common_pb";
import { SandboxStatus } from "@/gen/sandboxes/v1/sandboxes_pb";

import { SandboxPageTab } from "@/pages/sandboxes/types";

export const SANDBOX_ID_PREFIX_LENGTH = 8;
export const SANDBOX_PAGE_STORAGE_KEY = "alchemy:sandbox";
export const SANDBOX_PAGE_DETAILS_DEFAULT_WIDTH = 320;
export const SANDBOX_PAGE_DETAILS_MIN_WIDTH = 280;
export const SANDBOX_PAGE_DETAILS_MAX_WIDTH = 480;

export const SANDBOX_STATUS_TO_LABEL_MAP: Record<SandboxStatus, string> = {
  [SandboxStatus.UNSPECIFIED]: "Unknown",
  [SandboxStatus.STARTING]: "Starting",
  [SandboxStatus.RUNNING]: "Running",
  [SandboxStatus.STOPPED]: "Stopped",
  [SandboxStatus.FAILED]: "Failed",
  [SandboxStatus.LOST]: "Lost",
};

export const SANDBOX_STATUS_TO_TONE_MAP: Record<
  SandboxStatus,
  { color: RoleColor } | { variant: BeaconVariant }
> = {
  [SandboxStatus.UNSPECIFIED]: { variant: BeaconVariant.TERTIARY },
  [SandboxStatus.STARTING]: { color: "yellow" },
  [SandboxStatus.RUNNING]: { color: "success" },
  [SandboxStatus.STOPPED]: { variant: BeaconVariant.TERTIARY },
  [SandboxStatus.FAILED]: { color: "error" },
  [SandboxStatus.LOST]: { color: "error" },
};

export const SANDBOX_STATUS_TO_CHIP_TONE_MAP: Record<
  SandboxStatus,
  { color: RoleColor } | { variant: ChipVariant }
> = {
  [SandboxStatus.UNSPECIFIED]: { variant: ChipVariant.TERTIARY },
  [SandboxStatus.STARTING]: { color: "yellow" },
  [SandboxStatus.RUNNING]: { color: "success" },
  [SandboxStatus.STOPPED]: { variant: ChipVariant.TERTIARY },
  [SandboxStatus.FAILED]: { color: "error" },
  [SandboxStatus.LOST]: { color: "error" },
};

export const SANDBOX_LIVE_STATUSES = new Set<SandboxStatus>([SandboxStatus.STARTING]);

export const SANDBOX_STARTABLE_STATUSES = new Set<SandboxStatus>([
  SandboxStatus.STOPPED,
  SandboxStatus.FAILED,
]);

export const SANDBOX_NETWORK_TO_LABEL_MAP: Record<Network, string> = {
  [Network.UNSPECIFIED]: "None",
  [Network.NONE]: "None",
  [Network.EGRESS]: "Internet",
};

export const SANDBOX_NETWORKS = [Network.NONE, Network.EGRESS];

export const SANDBOX_PAGE_TABS_INSET = 16;

export const SANDBOX_PAGE_TABS = [
  SandboxPageTab.OVERVIEW,
  SandboxPageTab.METRICS,
  SandboxPageTab.COST,
  SandboxPageTab.MOUNTS,
] as const;

export const SANDBOX_PAGE_DISABLED_TABS: readonly SandboxPageTab[] = [SandboxPageTab.MOUNTS];

export const SANDBOX_PAGE_TAB_TO_LABEL_MAP: Record<SandboxPageTab, string> = {
  [SandboxPageTab.OVERVIEW]: "Overview",
  [SandboxPageTab.METRICS]: "Metrics",
  [SandboxPageTab.COST]: "Cost",
  [SandboxPageTab.MOUNTS]: "Mounts",
};
