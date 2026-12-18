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
  HOST_DEFAULT_VCPU_GROUP,
  HOST_TYPE_GROUPS,
} from "@/pages/hosts/constants";
import { getHostsBusyVcpus, mapTimeseriesToHostSeries } from "@/pages/hosts/utils";

import { useAlchemySearchParamChange, useHostOverviewSearch } from "@/module/hooks";
import type { HostOverviewSearch } from "@/module/schemas";

import { createHostMetricFilters } from "@/api/queries/metrics";

import { formatCount, formatRatio } from "@/utils/format";

interface HostVcpuWidgetProps {
  host: Host;
}

const HostVcpuWidget: FC<HostVcpuWidgetProps> = ({ host }) => {
  const { timeframe, vcpuGroup } = useHostOverviewSearch();
  const handleGroupChange = useAlchemySearchParamChange<HostOverviewSearch, "vcpuGroup">(
    "vcpuGroup",
    HOST_DEFAULT_VCPU_GROUP,
  );
  const { series, isLoading, labelFormatter } = useMetricTimeseries({
    timeframe,
    metrics: [Metric.HOST_FUNCTION_VCPUS, Metric.HOST_SANDBOX_VCPUS],
    filters: createHostMetricFilters(host.hostname),
  });
  const busy = getHostsBusyVcpus(host);
  const total = Number(host.vcpus);

  return (
    <MetricCard
      label="vCPU"
      value={formatRatio(total > 0 ? busy / total : 0, 0)}
      caption={`${formatCount(busy)} of ${formatCount(total)} vCPU`}
      chartHeight={HOST_CHART_HEIGHT}
      actions={
        <MetricGroupSelect
          value={vcpuGroup}
          groups={HOST_TYPE_GROUPS}
          onChange={handleGroupChange}
        />
      }
    >
      <MetricChart
        label="vCPU busy"
        max={vcpuGroup === MetricGroup.NONE ? total : undefined}
        series={mapTimeseriesToHostSeries(vcpuGroup, series[0], host)}
        isArea={vcpuGroup === MetricGroup.NONE}
        valueFormatter={formatCount}
        labelFormatter={labelFormatter}
        isLoading={isLoading}
      />
    </MetricCard>
  );
};

export default HostVcpuWidget;
