import type { FC, ReactNode } from "react";

import InfiniteTable from "@galaxy-io/dls/table/InfiniteTable";

import type { Event } from "@/gen/functions/v1/events_pb";

import { useEventOpen } from "@/components/events/hooks/useEventOpen";
import { EVENTS_TABLE_VARIANT_TO_COLUMNS_MAP } from "@/components/events/table/constants";
import type { EventsTableVariant } from "@/components/events/types";
import { TABLE_END_BORDER_CSS } from "@/components/table/constants";

import { useAlchemyLayoutSearch } from "@/module/hooks";

interface EventsTableProps {
  events: Event[];
  variant: EventsTableVariant;
  emptyState: ReactNode;
  isLoading?: boolean;
  onEndReached?: () => void;
}

const EventsTable: FC<EventsTableProps> = ({
  events,
  variant,
  emptyState,
  isLoading,
  onEndReached,
}) => {
  const openEvent = useEventOpen();
  const { invocationId } = useAlchemyLayoutSearch();

  return (
    <InfiniteTable<Event>
      ariaLabel="Events"
      className={TABLE_END_BORDER_CSS}
      columns={EVENTS_TABLE_VARIANT_TO_COLUMNS_MAP[variant]}
      data={events}
      getRowId={(event) => event.id}
      activeRowId={invocationId ?? null}
      onRowClick={openEvent}
      emptyState={emptyState}
      isLoading={isLoading}
      onEndReached={onEndReached}
    />
  );
};

export default EventsTable;
