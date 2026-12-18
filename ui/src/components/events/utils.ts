import { type Event, EventKind } from "@/gen/functions/v1/events_pb";
import { StartKind } from "@/gen/functions/v1/invocations_pb";

import {
  EVENT_KIND_TO_LABEL_MAP,
  EVENT_KIND_TO_STATUS_LABEL_MAP,
  EVENT_KIND_TO_TONE_MAP,
  EVENTS_EXPORT_COLUMNS,
} from "@/components/events/constants";
import {
  INVOCATION_STATUS_TO_LABEL_MAP,
  INVOCATION_STATUS_TO_TONE_MAP,
  START_KIND_TO_LABEL_MAP,
} from "@/components/invocations/constants";

import { formatMicros } from "@/utils/format";

const CSV_FORMULA_PATTERN = /^[=+\-@\t\r]/;

export const getEventTone = (event: Event) =>
  event.kind === EventKind.INVOCATION
    ? INVOCATION_STATUS_TO_TONE_MAP[event.status]
    : EVENT_KIND_TO_TONE_MAP[event.kind];

export const getEventStatusLabel = (event: Event) =>
  event.kind === EventKind.INVOCATION
    ? INVOCATION_STATUS_TO_LABEL_MAP[event.status]
    : EVENT_KIND_TO_STATUS_LABEL_MAP[event.kind];

export const getEventLabel = (event: Event) => {
  if (event.kind === EventKind.INVOCATION) {
    return `Invocation ${INVOCATION_STATUS_TO_LABEL_MAP[event.status].toLowerCase()}`;
  }
  if (event.kind === EventKind.INSTANCE_STARTED && event.startKind === StartKind.SNAPSHOT_RESTORE) {
    return "Snapshot restored";
  }
  return EVENT_KIND_TO_LABEL_MAP[event.kind];
};

export const getEventDetail = (event: Event) => {
  if (event.detail) {
    return event.detail;
  }
  return [
    event.version > 0n && `Version ${event.version}`,
    event.startKind !== StartKind.UNSPECIFIED &&
      `${START_KIND_TO_LABEL_MAP[event.startKind].toLowerCase()} start`,
    event.durationUs > 0n && formatMicros(event.durationUs),
  ]
    .filter(Boolean)
    .join(", ");
};

export const getEventReference = (event: Event) =>
  event.kind === EventKind.INVOCATION ? event.id : event.detail;

const escapeCsvCell = (value: string) => {
  const safe = CSV_FORMULA_PATTERN.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
};

export const createEventsCsv = (events: Event[]) =>
  [
    EVENTS_EXPORT_COLUMNS,
    ...events.map((event) => [
      event.id,
      EVENT_KIND_TO_LABEL_MAP[event.kind],
      getEventStatusLabel(event),
      event.workload,
      event.version > 0n ? String(event.version) : "",
      event.host,
      event.detail,
      event.durationUs > 0n ? String(event.durationUs) : "",
      new Date(Number(event.createdAt)).toISOString(),
    ]),
  ]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\n");
