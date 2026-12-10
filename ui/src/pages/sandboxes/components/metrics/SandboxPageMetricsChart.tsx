import type { FC } from "react";

import LineChart from "@galaxy-io/dls/charts/LineChart";
import type { ChartValueDomain } from "@galaxy-io/dls/charts/types";
import Box from "@galaxy-io/dls/layout/Box";
import Text, { TextSize } from "@galaxy-io/dls/text/Text";
import { FontFamily } from "@galaxy-io/dls/theme/enums";

import SandboxPageDetailsSection from "@/pages/sandboxes/components/details/SandboxPageDetailsSection";
import {
  SANDBOX_METRICS_CHART_HEIGHT,
  SANDBOX_METRICS_SERIES_KEY,
} from "@/pages/sandboxes/constants";

interface SandboxPageMetricsChartProps {
  label: string;
  value: string;
  points: { x: string; y: number | null }[];
  valueDomain: Partial<ChartValueDomain>;
  valueFormatter: (value: number) => string;
  labelFormatter: (label: string) => string;
  isLoading: boolean;
}

const SandboxPageMetricsChart: FC<SandboxPageMetricsChartProps> = ({
  label,
  value,
  points,
  valueDomain,
  valueFormatter,
  labelFormatter,
  isLoading,
}) => (
  <SandboxPageDetailsSection label={label}>
    <Text size={TextSize.HEADING_SM} family={FontFamily.MONO} isTabular>
      {value}
    </Text>
    <Box height={SANDBOX_METRICS_CHART_HEIGHT}>
      <LineChart
        ariaLabel={`${label} over time`}
        series={{ [SANDBOX_METRICS_SERIES_KEY]: { label } }}
        lines={[{ metric: SANDBOX_METRICS_SERIES_KEY, points }]}
        labelFormatter={labelFormatter}
        valueFormatter={valueFormatter}
        valueDomain={valueDomain}
        hasLegend={false}
        isLoading={isLoading}
      />
    </Box>
  </SandboxPageDetailsSection>
);

export default SandboxPageMetricsChart;
