import type { FC } from "react";

import LineChart from "@galaxy-io/dls/charts/LineChart";
import {
  ChartGrid,
  type ChartPalette,
  ChartSwatch,
  ChartValueAxisMode,
  type ChartValueDomain,
} from "@galaxy-io/dls/charts/types";
import Box from "@galaxy-io/dls/layout/Box";
import Flex, { AlignItems, FlexDirection, FlexVariant } from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";
import { FontFamily, Radius } from "@galaxy-io/dls/theme/enums";

import {
  SANDBOX_METRICS_SERIES_KEY,
  SANDBOX_USAGE_CHART_AXIS_HEIGHT,
  SANDBOX_USAGE_CHART_INSET,
  SANDBOX_USAGE_CHART_MIN_HEIGHT,
} from "@/pages/sandboxes/constants";

interface SandboxPageUsageMetricProps {
  label: string;
  color: ChartPalette;
  value: string;
  limit: string;
  points: { x: string; y: number | null }[];
  valueDomain: Partial<ChartValueDomain>;
  valueFormatter: (value: number) => string;
  labelFormatter: (label: string) => string;
  hasCategoryAxis: boolean;
  isLoading: boolean;
}

const SandboxPageUsageMetric: FC<SandboxPageUsageMetricProps> = ({
  label,
  color,
  value,
  limit,
  points,
  valueDomain,
  valueFormatter,
  labelFormatter,
  hasCategoryAxis,
  isLoading,
}) => (
  <Flex
    direction={FlexDirection.COLUMN}
    gap={12}
    padding={16}
    grow={1}
    variant={FlexVariant.PRIMARY}
    radius={Radius.LG}
    hasBorder
  >
    <Flex direction={FlexDirection.COLUMN} gap={4}>
      <Text as="h3" size={TextSize.BODY_SM} variant={TextVariant.TERTIARY}>
        {label}
      </Text>
      <Flex alignItems={AlignItems.BASELINE} gap={4}>
        <Text size={TextSize.HEADING_SM} family={FontFamily.MONO} isTabular>
          {value}
        </Text>
        <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY}>
          / {limit}
        </Text>
      </Flex>
    </Flex>
    <Flex
      grow={1}
      minHeight={
        hasCategoryAxis
          ? SANDBOX_USAGE_CHART_MIN_HEIGHT + SANDBOX_USAGE_CHART_AXIS_HEIGHT
          : SANDBOX_USAGE_CHART_MIN_HEIGHT
      }
    >
      <Box position="relative" width="100%">
        <Box position="absolute" inset={SANDBOX_USAGE_CHART_INSET}>
          <LineChart
            ariaLabel={`${label} over time`}
            series={{ [SANDBOX_METRICS_SERIES_KEY]: { label, color } }}
            lines={[{ metric: SANDBOX_METRICS_SERIES_KEY, points }]}
            labelFormatter={labelFormatter}
            valueFormatter={valueFormatter}
            valueDomain={valueDomain}
            valueAxis={ChartValueAxisMode.MAX}
            grid={ChartGrid.BOUNDS}
            hasCategoryAxis={hasCategoryAxis}
            swatch={ChartSwatch.SQUARE}
            hasLegend={false}
            isLoading={isLoading}
          />
        </Box>
      </Box>
    </Flex>
  </Flex>
);

export default SandboxPageUsageMetric;
