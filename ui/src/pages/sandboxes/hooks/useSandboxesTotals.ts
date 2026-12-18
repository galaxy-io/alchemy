import {
  isSandboxActive,
  sumSandboxDiskMib,
  sumSandboxMemoryMib,
  sumSandboxVcpus,
} from "@/components/sandboxes/utils";

import { useListHostsQuery } from "@/api/queries/hosts";
import { useSuspenseAllSandboxesQuery } from "@/api/queries/sandboxes";

import { sumBy } from "@/utils/sum";

export const useSandboxesTotals = () => {
  const { data: hostsData } = useListHostsQuery();
  const { data: sandboxes } = useSuspenseAllSandboxesQuery();
  const hosts = hostsData?.hosts ?? [];
  const active = sandboxes.filter(isSandboxActive);

  return {
    hostnames: hosts.map((host) => host.hostname),
    sandboxes: sandboxes.length,
    running: active.length,
    vcpus: sumSandboxVcpus(active),
    memoryMib: sumSandboxMemoryMib(active),
    hostVcpus: sumBy(hosts, (host) => Number(host.vcpus)),
    hostMemoryMib: sumBy(hosts, (host) => Number(host.memoryMib)),
    diskMib: sumSandboxDiskMib(active),
  };
};
