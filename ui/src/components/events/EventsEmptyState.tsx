import type { FC } from "react";

import { ListMagnifyingGlassIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";

import Button, { ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import EmptyLayout, { type EmptyLayoutSize } from "@galaxy-io/dls/layout/EmptyLayout";

import { INVOCATIONS_LONGEST_TIMEFRAME } from "@/components/invocations/constants";
import type { InvocationsTimeframe } from "@/components/invocations/types";

interface EventsEmptyStateProps {
  timeframe: InvocationsTimeframe;
  size?: EmptyLayoutSize;
  hasFilters?: boolean;
  onClear?: () => void;
}

const EventsEmptyState: FC<EventsEmptyStateProps> = ({
  timeframe,
  size,
  hasFilters = false,
  onClear,
}) =>
  hasFilters ? (
    <EmptyLayout
      size={size}
      icon={MagnifyingGlassIcon}
      header="No events match"
      actions={<Button label="Clear filters" variant={ButtonVariant.SECONDARY} onClick={onClear} />}
    />
  ) : (
    <EmptyLayout
      size={size}
      icon={ListMagnifyingGlassIcon}
      header="No events in this window"
      description={
        timeframe === INVOCATIONS_LONGEST_TIMEFRAME ? undefined : "Try a longer time range"
      }
    />
  );

export default EventsEmptyState;
