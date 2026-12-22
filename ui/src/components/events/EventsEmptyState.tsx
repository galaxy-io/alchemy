import type { FC } from "react";

import { ListMagnifyingGlassIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";

import Button, { ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import EmptyLayout from "@galaxy-io/dls/layout/EmptyLayout";

interface EventsEmptyStateProps {
  hasFilters: boolean;
  onClear: () => void;
}

const EventsEmptyState: FC<EventsEmptyStateProps> = ({ hasFilters, onClear }) =>
  hasFilters ? (
    <EmptyLayout
      icon={MagnifyingGlassIcon}
      header="No events match"
      actions={<Button label="Clear filters" variant={ButtonVariant.SECONDARY} onClick={onClear} />}
    />
  ) : (
    <EmptyLayout
      icon={ListMagnifyingGlassIcon}
      header="No events in this window"
      description="Try a longer time range"
    />
  );

export default EventsEmptyState;
