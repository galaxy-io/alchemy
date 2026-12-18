import type { FC } from "react";

import type { Host } from "@/gen/functions/v1/host_pb";
import { Metric } from "@/gen/metrics/v1/metrics_pb";

import { useMetricTimeseries } from "@/components/metrics/hooks/useMetricTimeseries";
import MetricCard from "@/components/metrics/MetricCard";
import MetricChart from "@/components/metrics/MetricChart";
import MetricGroupSelect from "@/components/metrics/MetricGroupSelect";
import { MetricGroup } from "@/components/metrics/types";

import {
  HOST_CHART_HEIGHT,
  HOST_DEFAULT_MEMORY_GROUP,
  HOST_TYPE_GROUPS,
} from "@/pages/hosts/constants";
import { getHostsBusyMemory, mapTimeseriesToHostSeries } from "@/pages/hosts/utils";

import { useAlchemySearchParamChange, useHostOverviewSearch } from "@/module/hooks";
import type { HostOverviewSearch } from "@/module/schemas";

import { createHostMetricFilters } from "@/api/queries/metrics";

import { formatMemory } from "@/utils/format";

interface HostMemoryWidgetProps {
  host: Host;
}

const HostMemoryWidget: FC<HostMemoryWidgetProps> = ({ host }) => {
  const { timeframe, memoryGroup } = useHostOverviewSearch();
  const handleGroupChange = useAlchemySearchParamChange<HostOverviewSearch, "memoryGroup">(
    "memoryGroup",
    HOST_DEFAULT_MEMORY_GROUP,
  );
  const { series, isLoading, labelFormatter } = useMetricTimeseries({
    timeframe,
    metrics: [Metric.HOST_FUNCTION_MEMORY_MIB, Metric.HOST_SANDBOX_MEMORY_MIB],
    filters: createHostMetricFilters(host.hostname),
  });

  return (
    <MetricCard
      label="Memory"
      value={formatMemory(getHostsBusyMemory(host))}
      caption={`of ${formatMemory(host.memoryMib)}`}
      chartHeight={HOST_CHART_HEIGHT}
      actions={
        <MetricGroupSelect
          value={memoryGroup}
          groups={HOST_TYPE_GROUPS}
          onChange={handleGroupChange}
        />
      }
    >
      <MetricChart
        label="Memory busy"
        max={memoryGroup === MetricGroup.NONE ? Number(host.memoryMib) : undefined}
        series={mapTimeseriesToHostSeries(memoryGroup, series[0], host)}
        isArea={memoryGroup === MetricGroup.NONE}
        valueFormatter={formatMemory}
        labelFormatter={labelFormatter}
        isLoading={isLoading}
      />
    </MetricCard>
  );
};

export default HostMemoryWidget;
