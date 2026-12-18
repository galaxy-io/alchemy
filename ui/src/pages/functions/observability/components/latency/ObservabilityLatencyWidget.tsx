import type { FC } from "react";

import { Metric } from "@/gen/metrics/v1/metrics_pb";

import MetricCard from "@/components/metrics/MetricCard";
import MetricChart from "@/components/metrics/MetricChart";
import MetricGroupSelect from "@/components/metrics/MetricGroupSelect";

import {
  OBSERVABILITY_CHART_HEIGHT,
  OBSERVABILITY_DEFAULT_LATENCY_GROUP,
  OBSERVABILITY_SERIES_GROUPS,
} from "@/pages/functions/observability/constants";
import { useObservabilitySeries } from "@/pages/functions/observability/hooks/useObservabilitySeries";
import { useObservabilityTimeseries } from "@/pages/functions/observability/hooks/useObservabilityTimeseries";
import { useObservabilityTotals } from "@/pages/functions/observability/hooks/useObservabilityTotals";

import { useAlchemySearchParamChange, useObservabilitySearch } from "@/module/hooks";
import type { ObservabilitySearch } from "@/module/schemas";

import { formatMillis } from "@/utils/format";

const OBSERVABILITY_LATENCY_METRICS = [
  Metric.INVOCATION_COUNT,
  Metric.INVOCATION_TOTAL_DURATION_P50,
];

const ObservabilityLatencyWidget: FC = () => {
  const { latencyGroup } = useObservabilitySearch();
  const handleGroupChange = useAlchemySearchParamChange<ObservabilitySearch, "latencyGroup">(
    "latencyGroup",
    OBSERVABILITY_DEFAULT_LATENCY_GROUP,
  );
  const { p50Ms, p95Ms } = useObservabilityTotals();
  const timeseries = useObservabilityTimeseries(OBSERVABILITY_LATENCY_METRICS, latencyGroup);
  const { series, isLoading } = useObservabilitySeries(latencyGroup, timeseries.series);

  return (
    <MetricCard
      label="Latency"
      value={formatMillis(p50Ms)}
      caption={`p50, p95 ${formatMillis(p95Ms)}`}
      chartHeight={OBSERVABILITY_CHART_HEIGHT}
      actions={
        <MetricGroupSelect
          value={latencyGroup}
          groups={OBSERVABILITY_SERIES_GROUPS}
          onChange={handleGroupChange}
        />
      }
    >
      <MetricChart
        label="Median latency"
        series={series}
        valueFormatter={formatMillis}
        labelFormatter={timeseries.labelFormatter}
        isLoading={timeseries.isLoading || isLoading}
      />
    </MetricCard>
  );
};

export default ObservabilityLatencyWidget;
