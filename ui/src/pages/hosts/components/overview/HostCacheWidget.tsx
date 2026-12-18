import type { FC } from "react";

import { ChartCurve } from "@galaxy-io/dls/charts/types";

import type { Host } from "@/gen/functions/v1/host_pb";
import { Metric } from "@/gen/metrics/v1/metrics_pb";

import { useMetricTimeseries } from "@/components/metrics/hooks/useMetricTimeseries";
import MetricCard from "@/components/metrics/MetricCard";
import MetricChart from "@/components/metrics/MetricChart";
import { MetricGroup } from "@/components/metrics/types";

import { HOST_CHART_HEIGHT } from "@/pages/hosts/constants";
import { formatHostsImageCount, mapTimeseriesToHostSeries } from "@/pages/hosts/utils";

import { useHostOverviewSearch } from "@/module/hooks";

import { createHostMetricFilters } from "@/api/queries/metrics";

import { formatBinaryBytes } from "@/utils/format";

interface HostCacheWidgetProps {
  host: Host;
}

const HostCacheWidget: FC<HostCacheWidgetProps> = ({ host }) => {
  const { timeframe } = useHostOverviewSearch();
  const { series, isLoading, labelFormatter } = useMetricTimeseries({
    timeframe,
    metrics: [Metric.HOST_ROOTFS_CACHE_BYTES],
    filters: createHostMetricFilters(host.hostname),
  });

  return (
    <MetricCard
      label="Rootfs cache"
      value={formatBinaryBytes(host.rootfsCacheBytes)}
      caption={formatHostsImageCount(host)}
      chartHeight={HOST_CHART_HEIGHT}
    >
      <MetricChart
        label="Rootfs cache"
        series={mapTimeseriesToHostSeries(MetricGroup.NONE, series[0], host)}
        isArea
        curve={ChartCurve.STEP}
        valueFormatter={formatBinaryBytes}
        labelFormatter={labelFormatter}
        isLoading={isLoading}
      />
    </MetricCard>
  );
};

export default HostCacheWidget;
