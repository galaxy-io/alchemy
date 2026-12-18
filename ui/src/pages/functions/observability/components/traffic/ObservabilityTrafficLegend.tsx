import type { FC } from "react";

import { styled } from "@linaria/react";

import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import Square, { SquareSize } from "@galaxy-io/dls/shapes/Square";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";
import type { RoleColor } from "@galaxy-io/dls/theme/tokens/types";

import {
  OBSERVABILITY_TRAFFIC_LEGEND_HEIGHT,
  OBSERVABILITY_TRAFFIC_LEGEND_OPACITIES,
} from "@/pages/functions/observability/components/traffic/constants";

const ObservabilityTrafficLegendStep = styled.span<{ $opacity: number }>`
  display: flex;
  opacity: ${({ $opacity }) => $opacity};
`;

interface ObservabilityTrafficLegendProps {
  color: RoleColor;
}

const ObservabilityTrafficLegend: FC<ObservabilityTrafficLegendProps> = ({ color }) => (
  <Flex
    alignItems={AlignItems.CENTER}
    gap={4}
    height={OBSERVABILITY_TRAFFIC_LEGEND_HEIGHT}
    aria-hidden
  >
    <Text size={TextSize.CAPTION} variant={TextVariant.SECONDARY}>
      Fewer
    </Text>
    {OBSERVABILITY_TRAFFIC_LEGEND_OPACITIES.map((opacity) => (
      <ObservabilityTrafficLegendStep key={opacity} $opacity={opacity}>
        <Square size={SquareSize.SMALL} color={color} />
      </ObservabilityTrafficLegendStep>
    ))}
    <Text size={TextSize.CAPTION} variant={TextVariant.SECONDARY}>
      More
    </Text>
  </Flex>
);

export default ObservabilityTrafficLegend;
