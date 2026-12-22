import type { FC } from "react";

import { ArrowRightIcon, ListMagnifyingGlassIcon } from "@phosphor-icons/react";

import Button, { ButtonSize, ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import EmptyLayout, { EmptyLayoutSize } from "@galaxy-io/dls/layout/EmptyLayout";
import ErrorLayout, { ErrorLayoutSize } from "@galaxy-io/dls/layout/ErrorLayout";

import EventsTable from "@/components/events/table/EventsTable";
import { EventsTableVariant } from "@/components/events/types";
import { useInvocationsTimeframeSince } from "@/components/invocations/hooks/useInvocationsTimeframeSince";
import SectionHeader from "@/components/SectionHeader";

import { HOSTS_EVENT_KINDS, HOSTS_EVENTS_PREVIEW_COUNT } from "@/pages/hosts/constants";

import { useAlchemySearchUpdate, useHostsSearch } from "@/module/hooks";
import type { HostsSearch } from "@/module/schemas";

import { useListEventsInfiniteQuery } from "@/api/queries/events";

const HostsEvents: FC = () => {
  const { timeframe, allEvents } = useHostsSearch();
  const updateSearch = useAlchemySearchUpdate<HostsSearch>();
  const sinceMs = useInvocationsTimeframeSince(timeframe);
  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useListEventsInfiniteQuery({ input: { kinds: HOSTS_EVENT_KINDS, sinceMs } });

  const events = data?.pages.flatMap((page) => page.events) ?? [];
  const total = data?.pages[0]?.pagination?.total;

  const handleToggle = () => {
    void updateSearch((prev) => ({ ...prev, allEvents: allEvents ? undefined : true }), {
      replace: true,
    });
  };

  return (
    <>
      <SectionHeader
        label="Events"
        count={total}
        actions={
          events.length > HOSTS_EVENTS_PREVIEW_COUNT && (
            <Button
              label={allEvents ? "Show latest" : "View all"}
              size={ButtonSize.SMALL}
              variant={ButtonVariant.TERTIARY}
              icon={allEvents ? undefined : ArrowRightIcon}
              isIconTrailing
              onClick={handleToggle}
            />
          )
        }
      />
      <EventsTable
        events={allEvents ? events : events.slice(0, HOSTS_EVENTS_PREVIEW_COUNT)}
        variant={EventsTableVariant.HOSTS}
        isLoading={isLoading || isFetchingNextPage}
        onEndReached={() => {
          if (allEvents && hasNextPage) void fetchNextPage();
        }}
        emptyState={
          isError ? (
            <ErrorLayout size={ErrorLayoutSize.SMALL} header="Failed to load events" />
          ) : (
            <EmptyLayout
              size={EmptyLayoutSize.SMALL}
              icon={ListMagnifyingGlassIcon}
              header="No events in this window"
              description="Try a longer time range"
            />
          )
        }
      />
    </>
  );
};

export default HostsEvents;
