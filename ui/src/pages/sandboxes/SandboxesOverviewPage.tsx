import { type FC, useMemo } from "react";

import {
  ArrowsClockwiseIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  TerminalIcon,
} from "@phosphor-icons/react";

import Button, { ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import Box from "@galaxy-io/dls/layout/Box";
import EmptyLayout, { EmptyLayoutSize } from "@galaxy-io/dls/layout/EmptyLayout";
import PageLayout from "@galaxy-io/dls/layout/PageLayout";

import { INVOCATIONS_DEFAULT_TIMEFRAME } from "@/components/invocations/constants";
import InvocationsTimeframeToggle from "@/components/invocations/InvocationsTimeframeToggle";
import ListSearch from "@/components/ListSearch";
import NavHeading from "@/components/NavHeading";
import SectionHeader from "@/components/SectionHeader";
import SandboxesGroupedTable from "@/components/sandboxes/table/SandboxesGroupedTable";
import { SandboxesTableVariant } from "@/components/sandboxes/table/types";
import ScrollFill from "@/components/scroll/ScrollFill";

import { SANDBOXES_OVERVIEW_SEARCH_WIDTH } from "@/pages/sandboxes/components/overview/constants";
import SandboxesOverviewMetrics from "@/pages/sandboxes/components/overview/SandboxesOverviewMetrics";

import { ALCHEMY_SANDBOX_CREATE_TITLE } from "@/module/constants";
import {
  useAlchemyFlowOpen,
  useAlchemySearchParamChange,
  useSandboxesOverviewSearch,
} from "@/module/hooks";
import type { SandboxesOverviewSearch } from "@/module/schemas";
import { AlchemyNavGroup, AlchemyNavItem, Flow } from "@/module/types";

import {
  createListSandboxesInput,
  useRefreshSandboxesQueries,
  useSuspenseListSandboxesInfiniteQuery,
} from "@/api/queries/sandboxes";

const SandboxesOverviewPage: FC = () => {
  const openFlow = useAlchemyFlowOpen();
  const refresh = useRefreshSandboxesQueries();
  const { q, timeframe } = useSandboxesOverviewSearch();
  const handleTimeframeChange = useAlchemySearchParamChange<SandboxesOverviewSearch, "timeframe">(
    "timeframe",
    INVOCATIONS_DEFAULT_TIMEFRAME,
  );

  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useSuspenseListSandboxesInfiniteQuery({ input: createListSandboxesInput({ q }) });
  const sandboxes = useMemo(() => data.pages.flatMap((page) => page.sandboxes), [data.pages]);

  return (
    <PageLayout
      header={
        <NavHeading group={AlchemyNavGroup.SANDBOXES} item={AlchemyNavItem.SANDBOXES_OVERVIEW} />
      }
      actions={
        <>
          <InvocationsTimeframeToggle value={timeframe} onChange={handleTimeframeChange} />
          <Button
            icon={ArrowsClockwiseIcon}
            variant={ButtonVariant.SECONDARY}
            ariaLabel="Refresh"
            tooltip="Refresh"
            onClick={refresh}
          />
          <Button
            label={ALCHEMY_SANDBOX_CREATE_TITLE}
            icon={PlusIcon}
            onClick={() => openFlow(Flow.CREATE_SANDBOX)}
          />
        </>
      }
    >
      <ScrollFill lead={<SandboxesOverviewMetrics />}>
        <SectionHeader
          label="Sandboxes"
          count={data.pages[0]?.pagination?.total ?? sandboxes.length}
          actions={
            <Box width={SANDBOXES_OVERVIEW_SEARCH_WIDTH}>
              <ListSearch placeholder="Search sandboxes" />
            </Box>
          }
        />
        <SandboxesGroupedTable
          sandboxes={sandboxes}
          variant={SandboxesTableVariant.OVERVIEW}
          emptyState={
            <EmptyLayout
              size={EmptyLayoutSize.SMALL}
              icon={q ? MagnifyingGlassIcon : TerminalIcon}
              header={q ? "No sandboxes match your search" : "No sandboxes yet"}
            />
          }
          onEndReached={hasNextPage && !isFetchingNextPage ? () => void fetchNextPage() : undefined}
        />
      </ScrollFill>
    </PageLayout>
  );
};

export default SandboxesOverviewPage;
