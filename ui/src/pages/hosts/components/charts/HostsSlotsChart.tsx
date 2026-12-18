import type { FC } from "react";

import BarChart, { type BarChartGroupDatum } from "@galaxy-io/dls/charts/BarChart";
import { ChartGrid, ChartSwatch, ChartValueAxisMode } from "@galaxy-io/dls/charts/types";

import { HOSTS_CHART_WORKLOADS_KEY } from "@/pages/hosts/constants";

import { formatCount } from "@/utils/format";

interface HostsSlotsChartProps {
  label: string;
  groups: BarChartGroupDatum<typeof HOSTS_CHART_WORKLOADS_KEY>[];
  labelFormatter: (bucket: string) => string;
  max?: number;
  hasCategoryAxis?: boolean;
  isLoading: boolean;
}

const HostsSlotsChart: FC<HostsSlotsChartProps> = ({
  label,
  groups,
  labelFormatter,
  max,
  hasCategoryAxis = true,
  isLoading,
}) => (
  <BarChart
    ariaLabel={label}
    series={{ [HOSTS_CHART_WORKLOADS_KEY]: { label } }}
    groups={groups}
    labelFormatter={labelFormatter}
    valueFormatter={formatCount}
    valueDomain={{ min: 0, max }}
    valueAxis={ChartValueAxisMode.NONE}
    grid={ChartGrid.BOUNDS}
    hasCategoryAxis={hasCategoryAxis}
    swatch={ChartSwatch.SQUARE}
    isLoading={isLoading}
  />
);

export default HostsSlotsChart;
