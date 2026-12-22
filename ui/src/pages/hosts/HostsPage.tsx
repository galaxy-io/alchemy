import type { FC } from "react";

import EmptyLayout, { EmptyLayoutSize } from "@galaxy-io/dls/layout/EmptyLayout";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import PageLayout from "@galaxy-io/dls/layout/PageLayout";
import ScrollArea from "@galaxy-io/dls/layout/ScrollArea";

import { HostDemand } from "@/gen/functions/v1/host_pb";

import SectionHeader from "@/components/SectionHeader";
import ScrollTakeover from "@/components/scroll/ScrollTakeover";

import HostsCard from "@/pages/hosts/components/card/HostsCard";
import HostsMemoryWidget from "@/pages/hosts/components/charts/HostsMemoryWidget";
import HostsVcpuWidget from "@/pages/hosts/components/charts/HostsVcpuWidget";
import HostsWorkloadsWidget from "@/pages/hosts/components/charts/HostsWorkloadsWidget";
import HostsEmptyActions from "@/pages/hosts/components/empty/HostsEmptyActions";
import HostsEmptyGraphic from "@/pages/hosts/components/empty/HostsEmptyGraphic";
import HostsEvents from "@/pages/hosts/components/HostsEvents";
import HostsPageActions from "@/pages/hosts/components/HostsPageActions";
import {
  HOSTS_CARD_GAP,
  HOSTS_CARD_WIDTH,
  HOSTS_DEMAND_TO_EMPTY_COPY_MAP,
} from "@/pages/hosts/constants";
import { useHostsUptime } from "@/pages/hosts/hooks/useHostsUptime";

import { useSuspenseListHostsQuery } from "@/api/queries/hosts";

const HostsPage: FC = () => {
  const { data: hostsData } = useSuspenseListHostsQuery();
  const uptime = useHostsUptime();

  const hosts = hostsData.hosts;

  if (!hosts.length) {
    return (
      <PageLayout header="Hosts">
        <EmptyLayout
          size={EmptyLayoutSize.LARGE}
          graphic={<HostsEmptyGraphic demand={hostsData.demand} />}
          actions={hostsData.demand !== HostDemand.WAITING && <HostsEmptyActions />}
          {...HOSTS_DEMAND_TO_EMPTY_COPY_MAP[hostsData.demand]}
        />
      </PageLayout>
    );
  }

  return (
    <PageLayout header="Hosts" actions={<HostsPageActions />}>
      <ScrollTakeover
        lead={
          <>
            <Flex gap={HOSTS_CARD_GAP} padding={16}>
              <HostsVcpuWidget hosts={hosts} />
              <HostsMemoryWidget hosts={hosts} />
              <HostsWorkloadsWidget hosts={hosts} />
            </Flex>
            <SectionHeader label="Hosts" count={hosts.length} />
            <ScrollArea ariaLabel="Hosts" canScrollHorizontally hasFadeEdges>
              <Flex gap={HOSTS_CARD_GAP} padding={[12, 16]} fillWidth>
                {hosts.map((host) => (
                  <Flex
                    key={host.hostname}
                    direction={FlexDirection.COLUMN}
                    width={HOSTS_CARD_WIDTH}
                    shrink={0}
                  >
                    <HostsCard host={host} uptime={uptime.get(host.hostname) ?? []} />
                  </Flex>
                ))}
              </Flex>
            </ScrollArea>
          </>
        }
      >
        <HostsEvents />
      </ScrollTakeover>
    </PageLayout>
  );
};

export default HostsPage;
