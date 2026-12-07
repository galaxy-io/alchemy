import type { FC } from "react";

import Beacon from "@galaxy-io/dls/beacons/Beacon";

import type { SandboxStatus } from "@/gen/sandboxes/v1/sandboxes_pb";

import {
  SANDBOX_LIVE_STATUSES,
  SANDBOX_STATUS_TO_LABEL_MAP,
  SANDBOX_STATUS_TO_TONE_MAP,
} from "@/pages/sandboxes/constants";

interface SandboxStatusBeaconProps {
  status: SandboxStatus;
}

const SandboxStatusBeacon: FC<SandboxStatusBeaconProps> = ({ status }) => (
  <Beacon
    label={SANDBOX_STATUS_TO_LABEL_MAP[status]}
    {...SANDBOX_STATUS_TO_TONE_MAP[status]}
    isPulse={SANDBOX_LIVE_STATUSES.has(status)}
  />
);

export default SandboxStatusBeacon;
