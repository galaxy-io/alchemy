import type { FC } from "react";

import { ArrowRightIcon } from "@phosphor-icons/react";

import Button, { ButtonSize, ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import { EmptyLayoutSize } from "@galaxy-io/dls/layout/EmptyLayout";
import ErrorLayout, { ErrorLayoutSize } from "@galaxy-io/dls/layout/ErrorLayout";

import EventsEmptyState from "@/components/events/EventsEmptyState";
import EventsTable from "@/components/events/table/EventsTable";
import { EventsTableVariant } from "@/components/events/types";
import { useInvocationsTimeframeSince } from "@/components/invocations/hooks/useInvocationsTimeframeSince";
import SectionHeader from "@/components/SectionHeader";
import ScrollTakeoverEmpty from "@/components/scroll/ScrollTakeoverEmpty";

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
          <ScrollTakeoverEmpty>
            {isError ? (
              <ErrorLayout size={ErrorLayoutSize.SMALL} header="Failed to load events" />
            ) : (
              <EventsEmptyState size={EmptyLayoutSize.SMALL} timeframe={timeframe} />
            )}
          </ScrollTakeoverEmpty>
        }
      />
    </>
  );
};

export default HostsEvents;
