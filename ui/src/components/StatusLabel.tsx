import type { FC } from "react";

import { InfoIcon } from "@phosphor-icons/react";

import Icon, { IconVariant } from "@galaxy-io/dls/icons/Icon";
import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import Square from "@galaxy-io/dls/shapes/Square";
import Text, { TextSize } from "@galaxy-io/dls/text/Text";
import { FontFamily } from "@galaxy-io/dls/theme/enums";

import type { StatusTone } from "@/types";

const STATUS_LABEL_REASON_ICON_SIZE = 14;

interface StatusLabelProps {
  tone: StatusTone;
  label: string;
  reason?: string;
}

const StatusLabel: FC<StatusLabelProps> = ({ tone, label, reason }) => (
  <Flex alignItems={AlignItems.CENTER} gap={8} minWidth={0}>
    <Square {...tone} />
    <Text size={TextSize.BODY_SM} lineClamp={1}>
      {label}
    </Text>
    {reason && (
      <Icon
        component={InfoIcon}
        variant={IconVariant.TERTIARY}
        size={STATUS_LABEL_REASON_ICON_SIZE}
        ariaLabel="Status reason"
        tooltip={
          <Text size={TextSize.CAPTION} family={FontFamily.MONO} isSelectable>
            {reason}
          </Text>
        }
      />
    )}
  </Flex>
);

export default StatusLabel;
