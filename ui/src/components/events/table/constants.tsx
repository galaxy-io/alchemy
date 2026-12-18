import Chip, { ChipSize, ChipVariant } from "@galaxy-io/dls/chips/Chip";
import type { TableColumn } from "@galaxy-io/dls/table/types";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";
import { FontFamily } from "@galaxy-io/dls/theme/enums";
import { EMPTY_VALUE } from "@galaxy-io/dls/utils/format";

import type { Event } from "@/gen/functions/v1/events_pb";

import {
  EVENT_KIND_TO_SUBJECT_MAP,
  EVENTS_TABLE_COLUMN_MIN_WIDTH_DETAIL,
  EVENTS_TABLE_COLUMN_WIDTH_DURATION,
  EVENTS_TABLE_COLUMN_WIDTH_FUNCTION,
  EVENTS_TABLE_COLUMN_WIDTH_FUNCTION_CREATED_AT,
  EVENTS_TABLE_COLUMN_WIDTH_FUNCTION_HOST,
  EVENTS_TABLE_COLUMN_WIDTH_HOST_CREATED_AT,
  EVENTS_TABLE_COLUMN_WIDTH_HOST_EVENT,
  EVENTS_TABLE_COLUMN_WIDTH_HOSTS_CREATED_AT,
  EVENTS_TABLE_COLUMN_WIDTH_HOSTS_EVENT,
  EVENTS_TABLE_COLUMN_WIDTH_HOSTS_HOST,
  EVENTS_TABLE_COLUMN_WIDTH_STATUS,
  EVENTS_TABLE_COLUMN_WIDTH_SUBJECT,
  EVENTS_TABLE_COLUMN_WIDTH_VERSION,
  EVENTS_TABLE_COLUMN_WIDTH_WORKLOAD,
} from "@/components/events/constants";
import EventWorkload from "@/components/events/EventWorkload";
import { EventsTableVariant } from "@/components/events/types";
import {
  getEventDetail,
  getEventLabel,
  getEventReference,
  getEventStatusLabel,
  getEventTone,
} from "@/components/events/utils";
import FunctionName from "@/components/functions/FunctionName";
import RelativeTime from "@/components/RelativeTime";
import StatusLabel from "@/components/StatusLabel";

import { formatMicros, formatVersion } from "@/utils/format";

const EVENTS_TABLE_EVENT_COLUMN: TableColumn<Event> = {
  id: "event",
  header: "Event",
  isRowHeader: true,
  cell: ({ row }) => <StatusLabel tone={getEventTone(row)} label={getEventLabel(row)} />,
};

const EVENTS_TABLE_HOST_COLUMN: TableColumn<Event> = {
  id: "host",
  header: "Host",
  cell: ({ row }) => (
    <Text size={TextSize.BODY_MD} family={FontFamily.MONO} lineClamp={1} shouldTooltipOnOverflow>
      {row.host || EMPTY_VALUE}
    </Text>
  ),
};

const EVENTS_TABLE_DETAIL_COLUMN: TableColumn<Event> = {
  id: "detail",
  header: "Detail",
  minWidth: EVENTS_TABLE_COLUMN_MIN_WIDTH_DETAIL,
  cell: ({ row }) => (
    <Text
      size={TextSize.BODY_MD}
      variant={TextVariant.SECONDARY}
      lineClamp={1}
      shouldTooltipOnOverflow
    >
      {getEventDetail(row) || EMPTY_VALUE}
    </Text>
  ),
};

const EVENTS_TABLE_CREATED_AT_COLUMN: TableColumn<Event> = {
  id: "created",
  header: "When",
  align: "right",
  cell: ({ row }) => <RelativeTime unixMillis={row.createdAt} />,
};

const EVENTS_TABLE_FUNCTIONS_COLUMNS: TableColumn<Event>[] = [
  {
    id: "status",
    header: "Status",
    width: EVENTS_TABLE_COLUMN_WIDTH_STATUS,
    cell: ({ row }) => <StatusLabel tone={getEventTone(row)} label={getEventStatusLabel(row)} />,
  },
  {
    id: "event",
    header: "Event",
    width: EVENTS_TABLE_COLUMN_WIDTH_SUBJECT,
    cell: ({ row }) => (
      <Chip
        label={EVENT_KIND_TO_SUBJECT_MAP[row.kind]}
        variant={ChipVariant.TERTIARY}
        size={ChipSize.SMALL}
      />
    ),
  },
  {
    id: "function",
    header: "Function",
    width: EVENTS_TABLE_COLUMN_WIDTH_FUNCTION,
    isRowHeader: true,
    cell: ({ row }) => <FunctionName functionId={row.functionId} fallback={row.workload} />,
  },
  {
    id: "version",
    header: "Version",
    width: EVENTS_TABLE_COLUMN_WIDTH_VERSION,
    cell: ({ row }) => <Text size={TextSize.BODY_MD}>{formatVersion(row.version)}</Text>,
  },
  { ...EVENTS_TABLE_HOST_COLUMN, width: EVENTS_TABLE_COLUMN_WIDTH_FUNCTION_HOST },
  {
    id: "reference",
    header: "Reference",
    minWidth: EVENTS_TABLE_COLUMN_MIN_WIDTH_DETAIL,
    cell: ({ row }) => (
      <Text
        size={TextSize.BODY_MD}
        family={FontFamily.MONO}
        variant={TextVariant.SECONDARY}
        lineClamp={1}
        shouldTooltipOnOverflow
      >
        {getEventReference(row) || EMPTY_VALUE}
      </Text>
    ),
  },
  {
    id: "duration",
    header: "Duration",
    width: EVENTS_TABLE_COLUMN_WIDTH_DURATION,
    align: "right",
    cell: ({ row }) => (
      <Text size={TextSize.BODY_MD} family={FontFamily.MONO} isTabular>
        {row.durationUs > 0n ? formatMicros(row.durationUs) : EMPTY_VALUE}
      </Text>
    ),
  },
  {
    ...EVENTS_TABLE_CREATED_AT_COLUMN,
    width: EVENTS_TABLE_COLUMN_WIDTH_FUNCTION_CREATED_AT,
  },
];

const EVENTS_TABLE_HOST_COLUMNS: TableColumn<Event>[] = [
  { ...EVENTS_TABLE_EVENT_COLUMN, width: EVENTS_TABLE_COLUMN_WIDTH_HOST_EVENT },
  {
    id: "workload",
    header: "Workload",
    width: EVENTS_TABLE_COLUMN_WIDTH_WORKLOAD,
    cell: ({ row }) => <EventWorkload event={row} emptyLabel="Host" />,
  },
  EVENTS_TABLE_DETAIL_COLUMN,
  { ...EVENTS_TABLE_CREATED_AT_COLUMN, width: EVENTS_TABLE_COLUMN_WIDTH_HOST_CREATED_AT },
];

const EVENTS_TABLE_HOSTS_COLUMNS: TableColumn<Event>[] = [
  { ...EVENTS_TABLE_EVENT_COLUMN, width: EVENTS_TABLE_COLUMN_WIDTH_HOSTS_EVENT },
  { ...EVENTS_TABLE_HOST_COLUMN, width: EVENTS_TABLE_COLUMN_WIDTH_HOSTS_HOST },
  {
    id: "workload",
    header: "Workload",
    width: EVENTS_TABLE_COLUMN_WIDTH_WORKLOAD,
    cell: ({ row }) => <EventWorkload event={row} emptyLabel={EMPTY_VALUE} />,
  },
  EVENTS_TABLE_DETAIL_COLUMN,
  { ...EVENTS_TABLE_CREATED_AT_COLUMN, width: EVENTS_TABLE_COLUMN_WIDTH_HOSTS_CREATED_AT },
];

export const EVENTS_TABLE_VARIANT_TO_COLUMNS_MAP: Record<EventsTableVariant, TableColumn<Event>[]> =
  {
    [EventsTableVariant.FUNCTIONS]: EVENTS_TABLE_FUNCTIONS_COLUMNS,
    [EventsTableVariant.HOST]: EVENTS_TABLE_HOST_COLUMNS,
    [EventsTableVariant.HOSTS]: EVENTS_TABLE_HOSTS_COLUMNS,
  };
