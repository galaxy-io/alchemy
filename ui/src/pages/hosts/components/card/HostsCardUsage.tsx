import type { FC } from "react";

import ProgressBar, {
  ProgressBarSize,
  ProgressBarVariant,
} from "@galaxy-io/dls/feedback/ProgressBar";
import Flex, { AlignItems, FlexDirection, JustifyContent } from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";
import { FontFamily } from "@galaxy-io/dls/theme/enums";

import { HOSTS_USAGE_WARNING_PERCENT } from "@/pages/hosts/constants";
import { getHostsPercent } from "@/pages/hosts/utils";

interface HostsCardUsageProps {
  label: string;
  used: number;
  budget: number;
  value: string;
}

const HostsCardUsage: FC<HostsCardUsageProps> = ({ label, used, budget, value }) => {
  const percent = getHostsPercent(used, budget);

  return (
    <Flex direction={FlexDirection.COLUMN} gap={8} minWidth={0}>
      <Flex justifyContent={JustifyContent.SPACE_BETWEEN} alignItems={AlignItems.CENTER}>
        <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY}>
          {label}
        </Text>
        <Text size={TextSize.BODY_MD} family={FontFamily.MONO} isTabular>
          {value}
        </Text>
      </Flex>
      {budget > 0 && (
        <ProgressBar
          ariaLabel={label}
          size={ProgressBarSize.X_SMALL}
          variant={
            percent >= HOSTS_USAGE_WARNING_PERCENT
              ? ProgressBarVariant.WARNING
              : ProgressBarVariant.PRIMARY
          }
          value={percent}
        />
      )}
    </Flex>
  );
};

export default HostsCardUsage;
