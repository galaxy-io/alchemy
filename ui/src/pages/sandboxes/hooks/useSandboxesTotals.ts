import { useMetricTimeseries } from "@/components/metrics/hooks/useMetricTimeseries";
import {
  isSandboxActive,
  sumSandboxDiskMib,
  sumSandboxMemoryMib,
  sumSandboxVcpus,
} from "@/components/sandboxes/utils";

import { SANDBOXES_TOTALS_METRICS } from "@/pages/sandboxes/constants";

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
  const { series } = useMetricTimeseries({ timeframe, metrics: SANDBOXES_TOTALS_METRICS });
  const hosts = hostsData?.hosts ?? [];
  const sandboxes = data.pages.flatMap((page) => page.sandboxes);
  const active = sandboxes.filter(isSandboxActive);
  const points = series[0]?.points ?? [];
  const sampled = (points[points.length - 1]?.values ?? []).map(Math.round);
  const [sampledCount = 0, sampledVcpus = 0, sampledMemoryMib = 0, sampledDiskMib = 0] = sampled;

  return {
    hostnames: hosts.map((host) => host.hostname),
    sandboxes: data.pages[0]?.pagination?.total ?? sandboxes.length,
    running: hasNextPage ? sampledCount : active.length,
    vcpus: hasNextPage ? sampledVcpus : sumSandboxVcpus(active),
    memoryMib: hasNextPage ? sampledMemoryMib : sumSandboxMemoryMib(active),
    hostVcpus: sumBy(hosts, (host) => Number(host.vcpus)),
    hostMemoryMib: sumBy(hosts, (host) => Number(host.memoryMib)),
    diskMib: hasNextPage ? sampledDiskMib : sumSandboxDiskMib(active),
  };
};
