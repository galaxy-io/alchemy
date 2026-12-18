import type { FC, ReactNode } from "react";

import Box from "@galaxy-io/dls/layout/Box";
import Flex, {
  AlignItems,
  FlexDirection,
  FlexVariant,
  JustifyContent,
} from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";
import { FontFamily, Radius } from "@galaxy-io/dls/theme/enums";

import { METRIC_CARD_HEADER_HEIGHT } from "@/components/metrics/constants";

interface MetricCardProps {
  label: string;
  value: string;
  caption: string;
  chartHeight: number;
  actions?: ReactNode;
  children: ReactNode;
}

const MetricCard: FC<MetricCardProps> = ({
  label,
  value,
  caption,
  chartHeight,
  actions,
  children,
}) => (
  <Flex
    direction={FlexDirection.COLUMN}
    gap={4}
    padding={[12, 16]}
    variant={FlexVariant.PRIMARY}
    radius={Radius.LG}
    hasBorder
    grow={1}
    basis={0}
    minWidth={0}
  >
    <Flex
      alignItems={AlignItems.CENTER}
      justifyContent={JustifyContent.SPACE_BETWEEN}
      height={METRIC_CARD_HEADER_HEIGHT}
    >
      <Text as="h3" size={TextSize.BODY_SM} variant={TextVariant.TERTIARY} lineClamp={1}>
        {label}
      </Text>
      {actions}
    </Flex>
    <Flex alignItems={AlignItems.BASELINE} gap={8} padding={[0, 0, 4]}>
      <Text size={TextSize.HEADING_MD} family={FontFamily.MONO} isTabular>
        {value}
      </Text>
      <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY} lineClamp={1}>
        {caption}
      </Text>
    </Flex>
    <Box height={chartHeight}>{children}</Box>
  </Flex>
);

export default MetricCard;
