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
  HOSTS_DEFAULT_VCPU_GROUP,
  HOSTS_HOST_GROUPS,
} from "@/pages/hosts/constants";
import { getHostsBusyVcpus, mapTimeseriesToHostsFleetSeries } from "@/pages/hosts/utils";

import { useAlchemySearchParamChange, useHostsSearch } from "@/module/hooks";
import type { HostsSearch } from "@/module/schemas";

import { formatCount, formatRatio } from "@/utils/format";
import { sumBy } from "@/utils/sum";

interface HostsVcpuWidgetProps {
  hosts: Host[];
}

const HostsVcpuWidget: FC<HostsVcpuWidgetProps> = ({ hosts }) => {
  const { timeframe, vcpuGroup } = useHostsSearch();
  const handleGroupChange = useAlchemySearchParamChange<HostsSearch, "vcpuGroup">(
    "vcpuGroup",
    HOSTS_DEFAULT_VCPU_GROUP,
  );
  const { series, isLoading, labelFormatter } = useMetricTimeseries({
    timeframe,
    metrics: [Metric.HOST_VCPUS_BUSY],
    group: vcpuGroup,
  });
  const busy = sumBy(hosts, getHostsBusyVcpus);
  const total = sumBy(hosts, (host) => Number(host.vcpus));

  return (
    <MetricCard
      label="vCPU"
      value={formatRatio(total > 0 ? busy / total : 0, 0)}
      caption={`${formatCount(busy)} of ${formatCount(total)} vCPU`}
      chartHeight={HOSTS_CHART_HEIGHT}
      actions={
        <MetricGroupSelect
          value={vcpuGroup}
          groups={HOSTS_HOST_GROUPS}
          onChange={handleGroupChange}
        />
      }
    >
      <MetricChart
        label="vCPU busy"
        max={
          vcpuGroup === MetricGroup.HOST
            ? Math.max(0, ...hosts.map((host) => Number(host.vcpus)))
            : total
        }
        series={mapTimeseriesToHostsFleetSeries(vcpuGroup, series, hosts)}
        isArea={vcpuGroup === MetricGroup.NONE}
        hasCategoryAxis={false}
        valueFormatter={formatCount}
        labelFormatter={labelFormatter}
        isLoading={isLoading}
      />
    </MetricCard>
  );
};

export default HostsVcpuWidget;
