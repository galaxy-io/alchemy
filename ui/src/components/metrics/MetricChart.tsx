import type { FC } from "react";

import AreaChart from "@galaxy-io/dls/charts/AreaChart";
import LineChart from "@galaxy-io/dls/charts/LineChart";
import {
  type ChartCurve,
  ChartGrid,
  type ChartSeriesStyle,
  type ChartSeriesStyles,
  ChartSwatch,
  ChartValueAxisMode,
} from "@galaxy-io/dls/charts/types";
import { useGalaxyTheme } from "@galaxy-io/dls/theme/useGalaxyTheme";

import type { MetricSeries } from "@/components/metrics/types";
import { createMetricValueDomain } from "@/components/metrics/utils";

interface MetricChartProps {
  label: string;
  series: MetricSeries[];
  max?: number;
  isArea?: boolean;
  curve?: ChartCurve;
  hasCategoryAxis?: boolean;
  valueFormatter: (value: number) => string;
  labelFormatter: (bucket: string) => string;
  isLoading: boolean;
}

const MetricChart: FC<MetricChartProps> = ({
  label,
  series,
  max,
  isArea = false,
  curve,
  hasCategoryAxis = true,
  valueFormatter,
  labelFormatter,
  isLoading,
}) => {
  const { theme } = useGalaxyTheme();

  const styles: ChartSeriesStyles<string> = Object.fromEntries(
    series.map((entry) => [
      entry.key,
      {
        label: entry.label,
        color: entry.color,
        hex: entry.color ? undefined : (theme.color.text.primary as ChartSeriesStyle["hex"]),
      },
    ]),
  );
  const data = series.map(({ key, points }) => ({ metric: key, points }));
  const shared = {
    ariaLabel: label,
    series: styles,
    curve,
    valueDomain: createMetricValueDomain(series, max),
    labelFormatter,
    valueFormatter,
    valueAxis: ChartValueAxisMode.NONE,
    grid: ChartGrid.BOUNDS,
    hasCategoryAxis,
    swatch: ChartSwatch.SQUARE,
    isLoading,
  };

  return isArea ? <AreaChart {...shared} areas={data} /> : <LineChart {...shared} lines={data} />;
};

export default MetricChart;
