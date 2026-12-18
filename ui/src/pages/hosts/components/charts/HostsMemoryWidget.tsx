import type { FC } from "react";

import type { Host } from "@/gen/functions/v1/host_pb";
import { Metric } from "@/gen/metrics/v1/metrics_pb";

import { useMetricTimeseries } from "@/components/metrics/hooks/useMetricTimeseries";
import MetricCard from "@/components/metrics/MetricCard";
import MetricChart from "@/components/metrics/MetricChart";
import MetricGroupSelect from "@/components/metrics/MetricGroupSelect";
import { MetricGroup } from "@/components/metrics/types";

import {
  HOSTS_CHART_HEIGHT,
  HOSTS_DEFAULT_MEMORY_GROUP,
  HOSTS_HOST_GROUPS,
} from "@/pages/hosts/constants";
import { getHostsBusyMemory, mapTimeseriesToHostsFleetSeries } from "@/pages/hosts/utils";

import { useAlchemySearchParamChange, useHostsSearch } from "@/module/hooks";
import type { HostsSearch } from "@/module/schemas";

import { formatMemory } from "@/utils/format";
import { sumBy } from "@/utils/sum";

interface HostsMemoryWidgetProps {
  hosts: Host[];
}

const HostsMemoryWidget: FC<HostsMemoryWidgetProps> = ({ hosts }) => {
  const { timeframe, memoryGroup } = useHostsSearch();
  const handleGroupChange = useAlchemySearchParamChange<HostsSearch, "memoryGroup">(
    "memoryGroup",
    HOSTS_DEFAULT_MEMORY_GROUP,
  );
  const { series, isLoading, labelFormatter } = useMetricTimeseries({
    timeframe,
    metrics: [Metric.HOST_MEMORY_MIB_BUSY],
    group: memoryGroup,
  });
  const total = sumBy(hosts, (host) => Number(host.memoryMib));

  return (
    <MetricCard
      label="Memory"
      value={formatMemory(sumBy(hosts, getHostsBusyMemory))}
      caption={`of ${formatMemory(total)}`}
      chartHeight={HOSTS_CHART_HEIGHT}
      actions={
        <MetricGroupSelect
          value={memoryGroup}
          groups={HOSTS_HOST_GROUPS}
          onChange={handleGroupChange}
        />
      }
    >
      <MetricChart
        label="Memory busy"
        max={
          memoryGroup === MetricGroup.HOST
            ? Math.max(0, ...hosts.map((host) => Number(host.memoryMib)))
            : total
        }
        series={mapTimeseriesToHostsFleetSeries(memoryGroup, series, hosts)}
        isArea={memoryGroup === MetricGroup.NONE}
        hasCategoryAxis={false}
        valueFormatter={formatMemory}
        labelFormatter={labelFormatter}
        isLoading={isLoading}
      />
    </MetricCard>
  );
};

export default HostsMemoryWidget;
