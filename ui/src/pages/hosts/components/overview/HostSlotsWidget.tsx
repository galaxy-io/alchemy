import type { FC } from "react";

import type { Host } from "@/gen/functions/v1/host_pb";

import { useMetricTimeseries } from "@/components/metrics/hooks/useMetricTimeseries";
import MetricCard from "@/components/metrics/MetricCard";
import MetricGroupSelect from "@/components/metrics/MetricGroupSelect";

import HostsSlotsChart from "@/pages/hosts/components/charts/HostsSlotsChart";
import {
  HOST_CHART_HEIGHT,
  HOST_DEFAULT_SLOTS_GROUP,
  HOST_TYPE_GROUPS,
  HOSTS_SLOT_METRICS,
} from "@/pages/hosts/constants";
import { getHostsSlotCounts, mapTimeseriesToHostsWorkloads } from "@/pages/hosts/utils";

import { useAlchemySearchParamChange, useHostOverviewSearch } from "@/module/hooks";
import type { HostOverviewSearch } from "@/module/schemas";

import { createHostMetricFilters } from "@/api/queries/metrics";

import { formatCount } from "@/utils/format";

interface HostSlotsWidgetProps {
  host: Host;
}

const HostSlotsWidget: FC<HostSlotsWidgetProps> = ({ host }) => {
  const { timeframe, slotsGroup } = useHostOverviewSearch();
  const handleGroupChange = useAlchemySearchParamChange<HostOverviewSearch, "slotsGroup">(
    "slotsGroup",
    HOST_DEFAULT_SLOTS_GROUP,
  );
  const { series, isLoading, labelFormatter } = useMetricTimeseries({
    timeframe,
    metrics: HOSTS_SLOT_METRICS,
    filters: createHostMetricFilters(host.hostname),
  });

  return (
    <MetricCard
      label="Slots"
      value={formatCount(host.slotsInUse)}
      caption={`of ${formatCount(host.slots)} in use`}
      chartHeight={HOST_CHART_HEIGHT}
      actions={
        <MetricGroupSelect
          value={slotsGroup}
          groups={HOST_TYPE_GROUPS}
          onChange={handleGroupChange}
        />
      }
    >
      <HostsSlotsChart
        label="Slots in use"
        groups={mapTimeseriesToHostsWorkloads(slotsGroup, series, getHostsSlotCounts(host), [host])}
        max={host.slots}
        labelFormatter={labelFormatter}
        isLoading={isLoading}
      />
    </MetricCard>
  );
};

export default HostSlotsWidget;
