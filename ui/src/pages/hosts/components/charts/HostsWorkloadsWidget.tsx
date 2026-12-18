import type { FC } from "react";

import type { Host } from "@/gen/functions/v1/host_pb";

import { useMetricTimeseries } from "@/components/metrics/hooks/useMetricTimeseries";
import MetricCard from "@/components/metrics/MetricCard";
import MetricGroupSelect from "@/components/metrics/MetricGroupSelect";

import HostsSlotsChart from "@/pages/hosts/components/charts/HostsSlotsChart";
import {
  HOSTS_CHART_HEIGHT,
  HOSTS_DEFAULT_WORKLOADS_GROUP,
  HOSTS_SLOT_METRICS,
  HOSTS_WORKLOADS_GROUPS,
} from "@/pages/hosts/constants";
import { HostsSlotKind } from "@/pages/hosts/types";
import { getHostsFleetSlotCounts, mapTimeseriesToHostsWorkloads } from "@/pages/hosts/utils";

import { useAlchemySearchParamChange, useHostsSearch } from "@/module/hooks";
import type { HostsSearch } from "@/module/schemas";

import { formatCount } from "@/utils/format";

interface HostsWorkloadsWidgetProps {
  hosts: Host[];
}

const HostsWorkloadsWidget: FC<HostsWorkloadsWidgetProps> = ({ hosts }) => {
  const { timeframe, workloadsGroup } = useHostsSearch();
  const handleGroupChange = useAlchemySearchParamChange<HostsSearch, "workloadsGroup">(
    "workloadsGroup",
    HOSTS_DEFAULT_WORKLOADS_GROUP,
  );
  const { series, isLoading, labelFormatter } = useMetricTimeseries({
    timeframe,
    metrics: HOSTS_SLOT_METRICS,
    group: workloadsGroup,
  });
  const counts = getHostsFleetSlotCounts(hosts);

  return (
    <MetricCard
      label="Workloads"
      value={formatCount(counts[HostsSlotKind.FUNCTION] + counts[HostsSlotKind.SANDBOX])}
      caption="running"
      chartHeight={HOSTS_CHART_HEIGHT}
      actions={
        <MetricGroupSelect
          value={workloadsGroup}
          groups={HOSTS_WORKLOADS_GROUPS}
          onChange={handleGroupChange}
        />
      }
    >
      <HostsSlotsChart
        label="Workloads"
        groups={mapTimeseriesToHostsWorkloads(workloadsGroup, series, counts, hosts)}
        labelFormatter={labelFormatter}
        hasCategoryAxis={false}
        isLoading={isLoading}
      />
    </MetricCard>
  );
};

export default HostsWorkloadsWidget;
