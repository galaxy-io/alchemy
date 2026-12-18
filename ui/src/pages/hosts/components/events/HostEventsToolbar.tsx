import type { FC } from "react";

import SelectInput from "@galaxy-io/dls/inputs/SelectInput";
import Box from "@galaxy-io/dls/layout/Box";
import Flex, { AlignItems, FlexWrap, JustifyContent } from "@galaxy-io/dls/layout/Flex";

import type { EventKind } from "@/gen/functions/v1/events_pb";

import {
  EVENT_WORKLOAD_FILTER_OPTIONS,
  EVENTS_DEFAULT_WORKLOAD_FILTER,
  EVENTS_SEARCH_WIDTH,
  EVENTS_WORKLOAD_FILTER_WIDTH,
} from "@/components/events/constants";
import EventsKindFilter from "@/components/events/EventsKindFilter";
import { INVOCATIONS_DEFAULT_TIMEFRAME } from "@/components/invocations/constants";
import InvocationsTimeframeToggle from "@/components/invocations/InvocationsTimeframeToggle";
import ListSearch from "@/components/ListSearch";

import {
  useAlchemySearchListChange,
  useAlchemySearchParamChange,
  useAlchemySearchUpdate,
  useHostEventsSearch,
} from "@/module/hooks";
import type { HostEventsSearch } from "@/module/schemas";

interface HostEventsToolbarProps {
  kinds: EventKind[];
  value: EventKind[];
}

const HostEventsToolbar: FC<HostEventsToolbarProps> = ({ kinds, value }) => {
  const { timeframe, workload } = useHostEventsSearch();
  const updateSearch = useAlchemySearchUpdate<HostEventsSearch>();
  const handleTimeframeChange = useAlchemySearchParamChange<HostEventsSearch, "timeframe">(
    "timeframe",
    INVOCATIONS_DEFAULT_TIMEFRAME,
  );
  const handleKindsChange = useAlchemySearchListChange<HostEventsSearch, "kinds">("kinds");

  const handleWorkloadChange = (next: typeof workload | null) => {
    void updateSearch(
      (prev) => ({
        ...prev,
        kinds: undefined,
        workload: next === null || next === EVENTS_DEFAULT_WORKLOAD_FILTER ? undefined : next,
      }),
      { replace: true },
    );
  };

  return (
    <Flex
      alignItems={AlignItems.CENTER}
      justifyContent={JustifyContent.SPACE_BETWEEN}
      wrap={FlexWrap.WRAP}
      gap={8}
      padding={[8, 16]}
      shrink={0}
    >
      <Flex alignItems={AlignItems.CENTER} gap={8}>
        <EventsKindFilter kinds={kinds} value={value} onChange={handleKindsChange} />
        <Box width={EVENTS_WORKLOAD_FILTER_WIDTH}>
          <SelectInput
            ariaLabel="Workloads"
            options={EVENT_WORKLOAD_FILTER_OPTIONS}
            value={workload}
            onChange={handleWorkloadChange}
            fillWidth
          />
        </Box>
        <InvocationsTimeframeToggle value={timeframe} onChange={handleTimeframeChange} />
      </Flex>
      <Box width={EVENTS_SEARCH_WIDTH}>
        <ListSearch placeholder="Search events" />
      </Box>
    </Flex>
  );
};

export default HostEventsToolbar;
