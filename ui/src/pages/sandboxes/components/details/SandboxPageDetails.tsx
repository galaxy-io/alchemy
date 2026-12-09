import type { FC } from "react";

import { ChartLineIcon, CurrencyDollarIcon } from "@phosphor-icons/react";
import { match } from "ts-pattern";

import EmptyLayout from "@galaxy-io/dls/layout/EmptyLayout";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import Tabs, { type TabItem } from "@galaxy-io/dls/navigation/Tabs";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import SandboxPageOverview from "@/pages/sandboxes/components/details/SandboxPageOverview";
import {
  SANDBOX_PAGE_DISABLED_TABS,
  SANDBOX_PAGE_TAB_TO_LABEL_MAP,
  SANDBOX_PAGE_TABS,
  SANDBOX_PAGE_TABS_INSET,
} from "@/pages/sandboxes/constants";
import { SandboxPageTab } from "@/pages/sandboxes/types";

import { useAlchemySearchUpdate, useSandboxSearch } from "@/module/hooks";
import type { SandboxSearch } from "@/module/schemas";

const SANDBOX_PAGE_TAB_ITEMS: TabItem<SandboxPageTab>[] = SANDBOX_PAGE_TABS.map((tab) => ({
  id: tab,
  label: SANDBOX_PAGE_TAB_TO_LABEL_MAP[tab],
  isDisabled: SANDBOX_PAGE_DISABLED_TABS.includes(tab),
}));

interface SandboxPageDetailsProps {
  sandbox: Sandbox;
}

const SandboxPageDetails: FC<SandboxPageDetailsProps> = ({ sandbox }) => {
  const search = useSandboxSearch();
  const tab =
    search.tab && !SANDBOX_PAGE_DISABLED_TABS.includes(search.tab)
      ? search.tab
      : SandboxPageTab.OVERVIEW;
  const updateSearch = useAlchemySearchUpdate<SandboxSearch>();

  const handleTabChange = (next: SandboxPageTab) => {
    void updateSearch(
      (prev) => ({ ...prev, tab: next === SandboxPageTab.OVERVIEW ? undefined : next }),
      { replace: true },
    );
  };

  return (
    <Flex direction={FlexDirection.COLUMN} height="100%" minHeight={0}>
      <Tabs
        ariaLabel="Sandbox"
        items={SANDBOX_PAGE_TAB_ITEMS}
        value={tab}
        onChange={handleTabChange}
        inset={SANDBOX_PAGE_TABS_INSET}
      />
      <Flex direction={FlexDirection.COLUMN} grow={1} basis={0} minHeight={0}>
        {match(tab)
          .with(SandboxPageTab.OVERVIEW, SandboxPageTab.MOUNTS, () => (
            <SandboxPageOverview sandbox={sandbox} />
          ))
          .with(SandboxPageTab.METRICS, () => (
            <EmptyLayout icon={ChartLineIcon} header="No metrics yet" />
          ))
          .with(SandboxPageTab.COST, () => (
            <EmptyLayout icon={CurrencyDollarIcon} header="No cost data yet" />
          ))
          .exhaustive()}
      </Flex>
    </Flex>
  );
};

export default SandboxPageDetails;
