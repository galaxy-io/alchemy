import type { FC } from "react";

import Chip, { ChipSize } from "@galaxy-io/dls/chips/Chip";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import {
  SANDBOX_STATUS_TO_CHIP_TONE_MAP,
  SANDBOX_STATUS_TO_LABEL_MAP,
} from "@/pages/sandboxes/constants";

interface SandboxStatusChipProps {
  sandbox: Sandbox;
}

const SandboxStatusChip: FC<SandboxStatusChipProps> = ({ sandbox }) => (
  <Chip
    label={SANDBOX_STATUS_TO_LABEL_MAP[sandbox.status]}
    size={ChipSize.SMALL}
    hasDot
    tooltip={sandbox.statusMessage || undefined}
    {...SANDBOX_STATUS_TO_CHIP_TONE_MAP[sandbox.status]}
  />
);

export default SandboxStatusChip;
