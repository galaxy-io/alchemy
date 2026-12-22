import { type FC, useMemo } from "react";

import { ArrowLeftIcon } from "@phosphor-icons/react";

import Button, { ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import Flex, { AlignItems, FlexDirection } from "@galaxy-io/dls/layout/Flex";
import PageLayout from "@galaxy-io/dls/layout/PageLayout";

import { FUNCTION_EVENT_KINDS } from "@/components/events/constants";
import EventsEmptyState from "@/components/events/EventsEmptyState";
import EventsTable from "@/components/events/table/EventsTable";
import { EventsTableVariant } from "@/components/events/types";
import { INVOCATIONS_DEFAULT_TIMEFRAME } from "@/components/invocations/constants";
import { useInvocationsTimeframeSince } from "@/components/invocations/hooks/useInvocationsTimeframeSince";
import InvocationsTimeframeToggle from "@/components/invocations/InvocationsTimeframeToggle";
import NavHeading from "@/components/NavHeading";
import RouterLink from "@/components/RouterLink";

import EventsToolbar from "@/pages/events/components/EventsToolbar";

import {
  useAlchemySearchParamChange,
  useAlchemySearchUpdate,
  useEventsSearch,
} from "@/module/hooks";
import { AlchemyPath, createAlchemyHref } from "@/module/paths";
import type { EventsSearch } from "@/module/schemas";
import { AlchemyNavGroup, AlchemyNavItem } from "@/module/types";

import { useSuspenseListEventsInfiniteQuery } from "@/api/queries/events";
import { createListSearchInput } from "@/api/utils";

const EventsPage: FC = () => {
  const { timeframe, q, kinds, functions, hosts, statuses } = useEventsSearch();
  const updateSearch = useAlchemySearchUpdate<EventsSearch>();
  const handleTimeframeChange = useAlchemySearchParamChange<EventsSearch, "timeframe">(
    "timeframe",
    INVOCATIONS_DEFAULT_TIMEFRAME,
  );
  const sinceMs = useInvocationsTimeframeSince(timeframe);

  const input = {
    ...createListSearchInput({ q }),
    kinds: kinds.length ? kinds : FUNCTION_EVENT_KINDS,
    functionIds: functions,
    hosts,
    statuses,
    sinceMs,
  };
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useSuspenseListEventsInfiniteQuery({ input });
  const events = useMemo(() => data.pages.flatMap((page) => page.events), [data.pages]);

  const handleClear = () => {
    void updateSearch(
      (prev) => ({
        ...prev,
        q: undefined,
        kinds: undefined,
        functions: undefined,
        hosts: undefined,
        statuses: undefined,
      }),
      { replace: true },
    );
  };

  return (
    <PageLayout
      header={
        <Flex alignItems={AlignItems.CENTER} gap={12}>
          <Button
            icon={ArrowLeftIcon}
            variant={ButtonVariant.TERTIARY}
            ariaLabel="Functions overview"
            tooltip="Functions overview"
            href={createAlchemyHref(AlchemyPath.FUNCTIONS_OVERVIEW)}
            as={RouterLink}
          />
          <NavHeading group={AlchemyNavGroup.FUNCTIONS} item={AlchemyNavItem.FUNCTIONS_EVENTS} />
        </Flex>
      }
      actions={<InvocationsTimeframeToggle value={timeframe} onChange={handleTimeframeChange} />}
      toolbar={<EventsToolbar />}
    >
      <Flex direction={FlexDirection.COLUMN} grow={1} basis={0} minHeight={0} fillWidth>
        <EventsTable
          events={events}
          variant={EventsTableVariant.FUNCTIONS}
          isLoading={isFetchingNextPage}
          onEndReached={() => {
            if (hasNextPage) void fetchNextPage();
          }}
          emptyState={
            <EventsEmptyState
              timeframe={timeframe}
              hasFilters={Boolean(
                q || kinds.length || functions.length || hosts.length || statuses.length,
              )}
              onClear={handleClear}
            />
          }
        />
      </Flex>
    </PageLayout>
  );
};

export default EventsPage;
