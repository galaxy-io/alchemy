import { Metric } from "@/gen/metrics/v1/metrics_pb";

import { useMetricTimeseries } from "@/components/metrics/hooks/useMetricTimeseries";
import { isSandboxActive, sumSandboxDiskMib } from "@/components/sandboxes/utils";

import { useSandboxesOverviewSearch } from "@/module/hooks";

import { useListHostsQuery } from "@/api/queries/hosts";
import {
  createListSandboxesInput,
  useSuspenseListSandboxesInfiniteQuery,
} from "@/api/queries/sandboxes";

import { sumBy } from "@/utils/sum";

export const useSandboxesTotals = () => {
  const { timeframe } = useSandboxesOverviewSearch();
  const { data: hostsData } = useListHostsQuery();
  const { data, hasNextPage } = useSuspenseListSandboxesInfiniteQuery({
    input: createListSandboxesInput({}),
  });
  const { series } = useMetricTimeseries({ timeframe, metrics: [Metric.SANDBOX_DISK_MIB] });
  const hosts = hostsData?.hosts ?? [];
  const sandboxes = data.pages.flatMap((page) => page.sandboxes);
  const points = series[0]?.points ?? [];
  const sampledDiskMib = points[points.length - 1]?.values[0] ?? 0;

  return {
    hostnames: hosts.map((host) => host.hostname),
    sandboxes: data.pages[0]?.pagination?.total ?? sandboxes.length,
    running: sumBy(hosts, (host) => host.sandboxes),
    vcpus: sumBy(hosts, (host) => Number(host.sandboxVcpus)),
    memoryMib: sumBy(hosts, (host) => Number(host.sandboxMemoryMib)),
    hostVcpus: sumBy(hosts, (host) => Number(host.vcpus)),
    hostMemoryMib: sumBy(hosts, (host) => Number(host.memoryMib)),
    diskMib: hasNextPage
      ? Math.round(sampledDiskMib)
      : sumSandboxDiskMib(sandboxes.filter(isSandboxActive)),
  };
};
