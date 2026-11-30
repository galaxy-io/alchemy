import { BeaconVariant } from "@galaxy-io/dls/beacons/Beacon";
import type { RoleColor } from "@galaxy-io/dls/theme/tokens/types";

import { Network } from "@/gen/functions/v1/common_pb";
import { SandboxStatus } from "@/gen/sandboxes/v1/sandboxes_pb";

export const SANDBOX_ID_PREFIX_LENGTH = 8;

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
