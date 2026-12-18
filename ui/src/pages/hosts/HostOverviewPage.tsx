import { type FC, useMemo } from "react";

import ChartGroupProvider from "@galaxy-io/dls/charts/ChartGroupProvider";
import Grid from "@galaxy-io/dls/layout/Grid";

import { METRIC_CARD_COLUMNS } from "@/components/metrics/constants";
import ScrollTakeover from "@/components/scroll/ScrollTakeover";

import HostCacheWidget from "@/pages/hosts/components/overview/HostCacheWidget";
import HostMemoryWidget from "@/pages/hosts/components/overview/HostMemoryWidget";
import HostSlotsWidget from "@/pages/hosts/components/overview/HostSlotsWidget";
import HostVcpuWidget from "@/pages/hosts/components/overview/HostVcpuWidget";
import HostWorkloads from "@/pages/hosts/components/overview/HostWorkloads";
import { createHostsWorkloads, getHostsInstances } from "@/pages/hosts/utils";

import { useHostParams } from "@/module/hooks";

import { createGetHostInput, useSuspenseGetHostQuery } from "@/api/queries/hosts";
import { useSuspenseListInstancesQuery } from "@/api/queries/instances";
import { createHostSandboxesInput, useSuspenseListSandboxesQuery } from "@/api/queries/sandboxes";

const HostOverviewPage: FC = () => {
  const { id } = useHostParams();
  const { data: hostData } = useSuspenseGetHostQuery({ input: createGetHostInput(id) });
  const { data: instancesData } = useSuspenseListInstancesQuery();
  const { data: sandboxesData } = useSuspenseListSandboxesQuery({
    input: createHostSandboxesInput(id),
  });
  const host = hostData.host;

  const workloads = useMemo(
    () =>
      host
        ? createHostsWorkloads(
            getHostsInstances(host, instancesData.instances),
            sandboxesData.sandboxes,
          )
        : [],
    [host, instancesData, sandboxesData],
  );

  if (!host) {
    return null;
  }

  return (
    <ScrollTakeover
      lead={
        <ChartGroupProvider>
          <Grid columns={METRIC_CARD_COLUMNS} gap={12} padding={16}>
            <HostVcpuWidget host={host} />
            <HostMemoryWidget host={host} />
            <HostCacheWidget host={host} />
            <HostSlotsWidget host={host} />
          </Grid>
        </ChartGroupProvider>
      }
    >
      <HostWorkloads workloads={workloads} />
    </ScrollTakeover>
  );
};

export default HostOverviewPage;
