import type { FC } from "react";

import MultiSelectInput from "@galaxy-io/dls/inputs/MultiSelectInput";
import Box from "@galaxy-io/dls/layout/Box";
import Flex, { AlignItems, FlexWrap, JustifyContent } from "@galaxy-io/dls/layout/Flex";

import {
  EVENTS_HOST_FILTER_WIDTH,
  EVENTS_SEARCH_WIDTH,
  EVENTS_STATUS_FILTER_WIDTH,
  EVENTS_WORKLOAD_FILTER_WIDTH,
  FUNCTION_EVENT_KINDS,
} from "@/components/events/constants";
import EventsKindFilter from "@/components/events/EventsKindFilter";
import InvocationsStatusFilter from "@/components/invocations/InvocationsStatusFilter";
import ListSearch from "@/components/ListSearch";

import { EVENTS_FUNCTIONS_INPUT } from "@/pages/events/constants";

import { useAlchemySearchListChange, useEventsSearch } from "@/module/hooks";
import type { EventsSearch } from "@/module/schemas";

import { useListFunctionsQuery } from "@/api/queries/functions";
import { useListHostsQuery } from "@/api/queries/hosts";

const EventsToolbar: FC = () => {
  const { kinds, functions, hosts, statuses } = useEventsSearch();
  const { data: functionsData } = useListFunctionsQuery({ input: EVENTS_FUNCTIONS_INPUT });
  const { data: hostsData } = useListHostsQuery();
  const handleKindsChange = useAlchemySearchListChange<EventsSearch, "kinds">("kinds");
  const handleFunctionsChange = useAlchemySearchListChange<EventsSearch, "functions">("functions");
  const handleHostsChange = useAlchemySearchListChange<EventsSearch, "hosts">("hosts");
  const handleStatusesChange = useAlchemySearchListChange<EventsSearch, "statuses">("statuses");

  return (
    <Flex
      alignItems={AlignItems.CENTER}
      justifyContent={JustifyContent.SPACE_BETWEEN}
      wrap={FlexWrap.WRAP}
      gap={8}
      fillWidth
    >
      <Flex alignItems={AlignItems.CENTER} gap={8}>
        <EventsKindFilter kinds={FUNCTION_EVENT_KINDS} value={kinds} onChange={handleKindsChange} />
        <Box width={EVENTS_WORKLOAD_FILTER_WIDTH}>
          <MultiSelectInput
            ariaLabel="Functions"
            placeholder="All functions"
            options={(functionsData?.functions ?? []).map(({ id, name }) => ({ id, label: name }))}
            value={functions}
            onChange={handleFunctionsChange}
            isSearchable
            fillWidth
          />
        </Box>
        <Box width={EVENTS_HOST_FILTER_WIDTH}>
          <MultiSelectInput
            ariaLabel="Hosts"
            placeholder="All hosts"
            options={(hostsData?.hosts ?? []).map(({ hostname }) => ({
              id: hostname,
              label: hostname,
            }))}
            value={hosts}
            onChange={handleHostsChange}
            fillWidth
          />
        </Box>
        <InvocationsStatusFilter
          value={statuses}
          onChange={handleStatusesChange}
          width={EVENTS_STATUS_FILTER_WIDTH}
        />
      </Flex>
      <Box width={EVENTS_SEARCH_WIDTH}>
        <ListSearch placeholder="Search by ID" />
      </Box>
    </Flex>
  );
};

export default EventsToolbar;
