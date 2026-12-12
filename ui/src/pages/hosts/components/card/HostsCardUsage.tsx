import type { FC } from "react";

import ProgressBar, { ProgressBarSize } from "@galaxy-io/dls/feedback/ProgressBar";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";

import Stat from "@/components/Stat";

import { getHostsPercent } from "@/pages/hosts/utils";

interface HostsCardUsageProps {
  label: string;
  used: number;
  budget: number;
  format: (value: number) => string;
}

const HostsCardUsage: FC<HostsCardUsageProps> = ({ label, used, budget, format }) => (
  <Flex direction={FlexDirection.COLUMN} gap={8} minWidth={0}>
    <Stat label={label} value={budget > 0 ? `${format(used)} / ${format(budget)}` : format(used)} />
    {budget > 0 && (
      <ProgressBar
        ariaLabel={label}
        size={ProgressBarSize.X_SMALL}
        color="blue"
        value={getHostsPercent(used, budget)}
      />
    )}
  </Flex>
);

export default HostsCardUsage;
