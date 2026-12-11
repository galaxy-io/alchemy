import type { FC } from "react";

import { css } from "@linaria/core";
import { ClockIcon } from "@phosphor-icons/react";

import Chip, { ChipSize, ChipVariant } from "@galaxy-io/dls/chips/Chip";

import { formatSandboxDuration } from "@/pages/sandboxes/utils";

const SANDBOX_PAGE_DURATION_CHIP_CSS = css`
  font-variant-numeric: tabular-nums;
`;

interface SandboxPageDurationChipProps {
  millis: number;
}

const SandboxPageDurationChip: FC<SandboxPageDurationChipProps> = ({ millis }) => (
  <Chip
    label={formatSandboxDuration(millis)}
    className={SANDBOX_PAGE_DURATION_CHIP_CSS}
    icon={ClockIcon}
    size={ChipSize.SMALL}
    variant={ChipVariant.INHERIT}
    isPill
  />
);

export default SandboxPageDurationChip;
