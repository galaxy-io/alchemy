import { type FC, useMemo } from "react";

import Divider from "@galaxy-io/dls/layout/Divider";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";

import { EVENTS_DEFAULT_WORKLOAD_FILTER } from "@/components/events/constants";
import EventsEmptyState from "@/components/events/EventsEmptyState";
import EventsTable from "@/components/events/table/EventsTable";
import { EventsTableVariant } from "@/components/events/types";
import { useInvocationsTimeframeSince } from "@/components/invocations/hooks/useInvocationsTimeframeSince";

import HostEventsToolbar from "@/pages/hosts/components/events/HostEventsToolbar";
import { getHostEventKinds } from "@/pages/hosts/utils";

import { useAlchemySearchUpdate, useHostEventsSearch, useHostParams } from "@/module/hooks";
import type { HostEventsSearch } from "@/module/schemas";

import { useSuspenseListEventsInfiniteQuery } from "@/api/queries/events";
import { createListSearchInput } from "@/api/utils";

const HostEventsPage: FC = () => {
  const { id } = useHostParams();
  const { timeframe, q, kinds, workload } = useHostEventsSearch();
  const updateSearch = useAlchemySearchUpdate<HostEventsSearch>();
  const sinceMs = useInvocationsTimeframeSince(timeframe);
  const workloadKinds = getHostEventKinds(workload);
  const visibleKinds = kinds.filter((kind) => workloadKinds.includes(kind));

  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useSuspenseListEventsInfiniteQuery({
      input: {
        ...createListSearchInput({ q }),
        kinds: visibleKinds.length ? visibleKinds : workloadKinds,
        hosts: [id],
        sinceMs,
      },
    });
  const events = useMemo(() => data.pages.flatMap((page) => page.events), [data.pages]);

  const handleClear = () => {
    void updateSearch(
      (prev) => ({ ...prev, q: undefined, kinds: undefined, workload: undefined }),
      { replace: true },
    );
  };

  return (
    <Flex direction={FlexDirection.COLUMN} grow={1} basis={0} minHeight={0} fillWidth>
      <HostEventsToolbar kinds={workloadKinds} value={visibleKinds} />
      <Divider />
      <Flex direction={FlexDirection.COLUMN} grow={1} basis={0} minHeight={0}>
        <EventsTable
          events={events}
          variant={EventsTableVariant.HOST}
          isLoading={isFetchingNextPage}
          onEndReached={() => {
            if (hasNextPage) void fetchNextPage();
          }}
          emptyState={
            <EventsEmptyState
              timeframe={timeframe}
              hasFilters={Boolean(
                q || visibleKinds.length || workload !== EVENTS_DEFAULT_WORKLOAD_FILTER,
              )}
              onClear={handleClear}
            />
          }
        />
      </Flex>
    </Flex>
  );
};

export default HostEventsPage;
