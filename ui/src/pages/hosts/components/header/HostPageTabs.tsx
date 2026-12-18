import type { FC } from "react";

import Tabs, { type TabLinkItem } from "@galaxy-io/dls/navigation/Tabs";

import type { Host } from "@/gen/functions/v1/host_pb";

import RouterLink from "@/components/RouterLink";

import {
  HOST_PAGE_TAB_TO_LABEL_MAP,
  HOST_PAGE_TAB_TO_PATH_MAP,
  HOST_PAGE_TABS,
  HOST_PAGE_TABS_INSET,
} from "@/pages/hosts/components/header/constants";
import { HostPageTab } from "@/pages/hosts/components/header/types";
import { getHostsInstances } from "@/pages/hosts/utils";

import { useAlchemyMatchRoute, useHostParams } from "@/module/hooks";
import { createAlchemyHref } from "@/module/paths";

import { useListInstancesQuery } from "@/api/queries/instances";

interface HostPageTabsProps {
  host: Host;
}

const HostPageTabs: FC<HostPageTabsProps> = ({ host }) => {
  const { id } = useHostParams();
  const matchRoute = useAlchemyMatchRoute();
  const { data: instancesData } = useListInstancesQuery();

  const tabToCountMap: Record<HostPageTab, number | undefined> = {
    [HostPageTab.OVERVIEW]: undefined,
    [HostPageTab.FUNCTIONS]: getHostsInstances(host, instancesData?.instances ?? []).length,
    [HostPageTab.SANDBOXES]: host.sandboxes,
    [HostPageTab.EVENTS]: undefined,
  };

  const items: TabLinkItem<HostPageTab>[] = HOST_PAGE_TABS.map((tab) => ({
    id: tab,
    label: HOST_PAGE_TAB_TO_LABEL_MAP[tab],
    count: tabToCountMap[tab],
    href: createAlchemyHref(HOST_PAGE_TAB_TO_PATH_MAP[tab], { id }),
  }));

  const activeTab =
    HOST_PAGE_TABS.find((tab) => matchRoute(HOST_PAGE_TAB_TO_PATH_MAP[tab], { params: { id } })) ??
    HostPageTab.OVERVIEW;

  return (
    <Tabs
      ariaLabel="Host"
      as={RouterLink}
      items={items}
      value={activeTab}
      inset={HOST_PAGE_TABS_INSET}
    />
  );
};

export default HostPageTabs;
