import { type FC, useMemo } from "react";

import BarChart from "@galaxy-io/dls/charts/BarChart";
import {
  ChartGrid,
  type ChartSelection,
  type ChartSelectionEvent,
  ChartSwatch,
  ChartValueAxisMode,
} from "@galaxy-io/dls/charts/types";

import { Metric } from "@/gen/metrics/v1/metrics_pb";

import MetricCard from "@/components/metrics/MetricCard";
import MetricGroupSelect from "@/components/metrics/MetricGroupSelect";
import type { MetricGroup } from "@/components/metrics/types";

import {
  OBSERVABILITY_INVOCATIONS_GROUP_TO_ARIA_LABEL_MAP,
  OBSERVABILITY_INVOCATIONS_LABEL,
  OBSERVABILITY_INVOCATIONS_SERIES,
} from "@/pages/functions/observability/components/invocations/constants";
import {
  getObservabilityInvocationsFunctionIds,
  getObservabilityInvocationsSeriesKey,
  mapChartSelectionToInvocationsFilter,
  mapTimeseriesToInvocationsGroups,
} from "@/pages/functions/observability/components/invocations/utils";
import {
  OBSERVABILITY_CHART_HEIGHT,
  OBSERVABILITY_DEFAULT_INVOCATIONS_GROUP,
  OBSERVABILITY_INVOCATIONS_GROUPS,
} from "@/pages/functions/observability/constants";
import { useObservabilityFunctionsById } from "@/pages/functions/observability/hooks/useObservabilityFunctionsById";
import { useObservabilityTimeseries } from "@/pages/functions/observability/hooks/useObservabilityTimeseries";
import { useObservabilityTotals } from "@/pages/functions/observability/hooks/useObservabilityTotals";

import { useAlchemySearchUpdate, useObservabilitySearch } from "@/module/hooks";
import type { ObservabilitySearch } from "@/module/schemas";

import { formatCount } from "@/utils/format";

const OBSERVABILITY_INVOCATIONS_METRICS = [Metric.INVOCATION_COUNT];
const OBSERVABILITY_INVOCATIONS_MIN_SEGMENT_LENGTH = 2;

const ObservabilityInvocationsWidget: FC = () => {
  const updateSearch = useAlchemySearchUpdate<ObservabilitySearch>();
  const { invocationsBucket, invocationsStatus, invocationsGroup, invocationsFunction } =
    useObservabilitySearch();
  const handleGroupChange = (next: MetricGroup) => {
    void updateSearch(
      (prev) => ({
        ...prev,
        invocationsGroup: next === OBSERVABILITY_DEFAULT_INVOCATIONS_GROUP ? undefined : next,
        invocationsStatus: undefined,
        invocationsFunction: undefined,
      }),
      { replace: true },
    );
  };
  const { count } = useObservabilityTotals();
  const { series, isLoading, labelFormatter } = useObservabilityTimeseries(
    OBSERVABILITY_INVOCATIONS_METRICS,
    invocationsGroup,
  );

  const functionIds = useMemo(
    () => getObservabilityInvocationsFunctionIds(invocationsGroup, series),
    [invocationsGroup, series],
  );
  const { functionsById, isLoading: isFunctionsLoading } =
    useObservabilityFunctionsById(functionIds);

  const groups = useMemo(
    () => mapTimeseriesToInvocationsGroups(invocationsGroup, series, functionsById),
    [invocationsGroup, series, functionsById],
  );

  const selection = useMemo<ChartSelection | null>(() => {
    const seriesKey = getObservabilityInvocationsSeriesKey(
      invocationsGroup,
      invocationsStatus,
      invocationsFunction,
    );
    return invocationsBucket === undefined && seriesKey === undefined
      ? null
      : { categoryKey: invocationsBucket?.toString(), seriesKey };
  }, [invocationsGroup, invocationsBucket, invocationsStatus, invocationsFunction]);

  const handleSelect = ({ categoryKey, seriesKey }: ChartSelectionEvent) => {
    const isSelected = selection?.categoryKey === categoryKey && selection?.seriesKey === seriesKey;
    const filter = mapChartSelectionToInvocationsFilter(
      invocationsGroup,
      isSelected ? undefined : { categoryKey, seriesKey },
    );
    void updateSearch((prev) => ({ ...prev, ...filter }));
  };

  return (
    <MetricCard
      label={OBSERVABILITY_INVOCATIONS_LABEL}
      value={formatCount(count)}
      caption="invocations"
      chartHeight={OBSERVABILITY_CHART_HEIGHT}
      actions={
        <MetricGroupSelect
          value={invocationsGroup}
          groups={OBSERVABILITY_INVOCATIONS_GROUPS}
          onChange={handleGroupChange}
        />
      }
    >
      <BarChart
        ariaLabel={
          OBSERVABILITY_INVOCATIONS_GROUP_TO_ARIA_LABEL_MAP[invocationsGroup] ??
          OBSERVABILITY_INVOCATIONS_LABEL
        }
        series={OBSERVABILITY_INVOCATIONS_SERIES}
        groups={groups}
        labelFormatter={labelFormatter}
        valueFormatter={formatCount}
        valueAxis={ChartValueAxisMode.NONE}
        grid={ChartGrid.BOUNDS}
        swatch={ChartSwatch.SQUARE}
        minSegmentLength={OBSERVABILITY_INVOCATIONS_MIN_SEGMENT_LENGTH}
        selection={selection}
        onSelect={handleSelect}
        isLoading={isLoading || isFunctionsLoading}
      />
    </MetricCard>
  );
};

export default ObservabilityInvocationsWidget;
