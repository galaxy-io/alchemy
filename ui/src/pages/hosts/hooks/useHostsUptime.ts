import { MetricDimension, MetricGranularity } from "@/gen/metrics/v1/metrics_pb";

import { useInvocationsTimeframeSince } from "@/components/invocations/hooks/useInvocationsTimeframeSince";
import { InvocationsTimeframe } from "@/components/invocations/types";

import { HOSTS_UPTIME_METRICS } from "@/pages/hosts/constants";
import { mapTimeseriesToHostsUptime } from "@/pages/hosts/utils";

import { createMetricsTimeseriesInput, useQueryTimeseriesQuery } from "@/api/queries/metrics";

export const useHostsUptime = () => {
  const sinceMs = useInvocationsTimeframeSince(InvocationsTimeframe.TWENTY_FOUR_HOURS);
  const { data } = useQueryTimeseriesQuery({
    input: createMetricsTimeseriesInput({
      metrics: HOSTS_UPTIME_METRICS,
      groupBy: MetricDimension.HOST,
      sinceMs,
      granularity: MetricGranularity.HOUR,
    }),
    options: { placeholderData: (previous) => previous },
  });

  return mapTimeseriesToHostsUptime(data?.series ?? []);
};
