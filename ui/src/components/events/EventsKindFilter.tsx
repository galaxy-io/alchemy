import type { FC } from "react";

import MultiSelectInput from "@galaxy-io/dls/inputs/MultiSelectInput";
import Box from "@galaxy-io/dls/layout/Box";

import { EventKind } from "@/gen/functions/v1/events_pb";

import { EVENT_KIND_TO_LABEL_MAP, EVENTS_KIND_FILTER_WIDTH } from "@/components/events/constants";

import { mapOptionIdToEnum } from "@/utils/select";

interface EventsKindFilterProps {
  kinds: EventKind[];
  value: EventKind[];
  onChange: (kinds: EventKind[]) => void;
}

const EventsKindFilter: FC<EventsKindFilterProps> = ({ kinds, value, onChange }) => (
  <Box width={EVENTS_KIND_FILTER_WIDTH}>
    <MultiSelectInput
      ariaLabel="Events"
      placeholder="All events"
      options={kinds.map((kind) => ({ id: String(kind), label: EVENT_KIND_TO_LABEL_MAP[kind] }))}
      value={value.map(String)}
      onChange={(ids) => onChange(ids.map((id) => mapOptionIdToEnum(EventKind, id)))}
      fillWidth
    />
  </Box>
);

export default EventsKindFilter;
