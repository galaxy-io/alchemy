import type { FC } from "react";

import type { ChartCurve } from "@galaxy-io/dls/charts/types";
import type { RoleColor } from "@galaxy-io/dls/theme/tokens/types";

import type { Metric } from "@/gen/metrics/v1/metrics_pb";

import { useMetricTimeseries } from "@/components/metrics/hooks/useMetricTimeseries";
import MetricCard from "@/components/metrics/MetricCard";
import MetricChart from "@/components/metrics/MetricChart";
import MetricGroupSelect from "@/components/metrics/MetricGroupSelect";
import { MetricGroup } from "@/components/metrics/types";
import {
  mapTimeseriesToHostMetricSeries,
  mapTimeseriesToMetricPoints,
} from "@/components/metrics/utils";

import {
  SANDBOXES_OVERVIEW_CHART_HEIGHT,
  SANDBOXES_OVERVIEW_GROUPS,
} from "@/pages/sandboxes/components/overview/constants";
import type { SandboxesOverviewGroupParam } from "@/pages/sandboxes/components/overview/types";

import { useAlchemySearchParamChange, useSandboxesOverviewSearch } from "@/module/hooks";
import type { SandboxesOverviewSearch } from "@/module/schemas";

interface SandboxesOverviewWidgetProps {
  label: string;
  value: string;
  caption: string;
  metric: Metric;
  groupParam: SandboxesOverviewGroupParam;
  defaultGroup: MetricGroup;
  seriesLabel: string;
  seriesColor?: RoleColor;
  max?: number;
  curve?: ChartCurve;
  hostnames: string[];
  valueFormatter: (value: number) => string;
}

const SandboxesOverviewWidget: FC<SandboxesOverviewWidgetProps> = ({
  label,
  value,
  caption,
  metric,
  groupParam,
  defaultGroup,
  seriesLabel,
  seriesColor,
  max,
  curve,
  hostnames,
  valueFormatter,
}) => {
  const { timeframe, [groupParam]: group } = useSandboxesOverviewSearch();
  const handleGroupChange = useAlchemySearchParamChange<
    SandboxesOverviewSearch,
    SandboxesOverviewGroupParam
  >(groupParam, defaultGroup);
  const { series, isLoading, labelFormatter } = useMetricTimeseries({
    timeframe,
    metrics: [metric],
    group,
  });
  const isGrouped = group === MetricGroup.HOST;

  return (
    <MetricCard
      label={label}
      value={value}
      caption={caption}
      chartHeight={SANDBOXES_OVERVIEW_CHART_HEIGHT}
      actions={
        <MetricGroupSelect
          value={group}
          groups={SANDBOXES_OVERVIEW_GROUPS}
          onChange={handleGroupChange}
        />
      }
    >
      <MetricChart
        label={label}
        series={
          isGrouped
            ? mapTimeseriesToHostMetricSeries(series, hostnames)
            : [
                {
                  key: seriesLabel,
                  label: seriesLabel,
                  color: seriesColor,
                  points: mapTimeseriesToMetricPoints(series[0]),
                },
              ]
        }
        isArea={!isGrouped}
        max={isGrouped ? undefined : max}
        curve={curve}
        valueFormatter={valueFormatter}
        labelFormatter={labelFormatter}
        isLoading={isLoading}
      />
    </MetricCard>
  );
};

export default SandboxesOverviewWidget;
