import type { SelectOption } from "@galaxy-io/dls/inputs/SelectInput";
import { SquareVariant } from "@galaxy-io/dls/shapes/Square";

import { EventKind } from "@/gen/functions/v1/events_pb";

import { EventWorkloadFilter } from "@/components/events/types";

import type { StatusTone } from "@/types";

export const EVENT_KIND_TO_LABEL_MAP: Record<EventKind, string> = {
  [EventKind.UNSPECIFIED]: "Unknown",
  [EventKind.INVOCATION]: "Invocation",
  [EventKind.FUNCTION_CREATED]: "Function created",
  [EventKind.FUNCTION_UPDATED]: "Settings updated",
  [EventKind.FUNCTION_DELETED]: "Function deleted",
  [EventKind.VERSION_READY]: "Version deployed",
  [EventKind.VERSION_FAILED]: "Version failed",
  [EventKind.INSTANCE_STARTED]: "Instance started",
  [EventKind.INSTANCE_RELEASED]: "Instance released",
  [EventKind.SANDBOX_STARTED]: "Sandbox started",
  [EventKind.SANDBOX_STOPPED]: "Sandbox stopped",
  [EventKind.SANDBOX_FAILED]: "Sandbox failed",
  [EventKind.SANDBOX_LOST]: "Sandbox lost",
  [EventKind.SANDBOX_DELETED]: "Sandbox deleted",
  [EventKind.SANDBOX_BACKED_UP]: "Sandbox backed up",
  [EventKind.HOST_JOINED]: "Host joined",
  [EventKind.HOST_MEMORY_HIGH]: "Memory above 80%",
  [EventKind.IMAGE_CACHED]: "Image cached",
};

export const EVENT_KIND_TO_STATUS_LABEL_MAP: Record<EventKind, string> = {
  [EventKind.UNSPECIFIED]: "Unknown",
  [EventKind.INVOCATION]: "Invocation",
  [EventKind.FUNCTION_CREATED]: "Created",
  [EventKind.FUNCTION_UPDATED]: "Updated",
  [EventKind.FUNCTION_DELETED]: "Deleted",
  [EventKind.VERSION_READY]: "Deployed",
  [EventKind.VERSION_FAILED]: "Failed",
  [EventKind.INSTANCE_STARTED]: "Started",
  [EventKind.INSTANCE_RELEASED]: "Released",
  [EventKind.SANDBOX_STARTED]: "Started",
  [EventKind.SANDBOX_STOPPED]: "Stopped",
  [EventKind.SANDBOX_FAILED]: "Failed",
  [EventKind.SANDBOX_LOST]: "Lost",
  [EventKind.SANDBOX_DELETED]: "Deleted",
  [EventKind.SANDBOX_BACKED_UP]: "Backed up",
  [EventKind.HOST_JOINED]: "Joined",
  [EventKind.HOST_MEMORY_HIGH]: "Memory high",
  [EventKind.IMAGE_CACHED]: "Cached",
};

export const EVENT_KIND_TO_SUBJECT_MAP: Record<EventKind, string> = {
  [EventKind.UNSPECIFIED]: "Unknown",
  [EventKind.INVOCATION]: "Invocation",
  [EventKind.FUNCTION_CREATED]: "Function",
  [EventKind.FUNCTION_UPDATED]: "Settings",
  [EventKind.FUNCTION_DELETED]: "Function",
  [EventKind.VERSION_READY]: "Version",
  [EventKind.VERSION_FAILED]: "Version",
  [EventKind.INSTANCE_STARTED]: "Instance",
  [EventKind.INSTANCE_RELEASED]: "Instance",
  [EventKind.SANDBOX_STARTED]: "Sandbox",
  [EventKind.SANDBOX_STOPPED]: "Sandbox",
  [EventKind.SANDBOX_FAILED]: "Sandbox",
  [EventKind.SANDBOX_LOST]: "Sandbox",
  [EventKind.SANDBOX_DELETED]: "Sandbox",
  [EventKind.SANDBOX_BACKED_UP]: "Sandbox",
  [EventKind.HOST_JOINED]: "Host",
  [EventKind.HOST_MEMORY_HIGH]: "Host",
  [EventKind.IMAGE_CACHED]: "Host",
};

export const EVENT_KIND_TO_TONE_MAP: Record<EventKind, StatusTone> = {
  [EventKind.UNSPECIFIED]: { variant: SquareVariant.TERTIARY },
  [EventKind.INVOCATION]: { variant: SquareVariant.TERTIARY },
  [EventKind.FUNCTION_CREATED]: { variant: SquareVariant.TERTIARY },
  [EventKind.FUNCTION_UPDATED]: { variant: SquareVariant.TERTIARY },
  [EventKind.FUNCTION_DELETED]: { variant: SquareVariant.TERTIARY },
  [EventKind.VERSION_READY]: { variant: SquareVariant.TERTIARY },
  [EventKind.VERSION_FAILED]: { color: "error" },
  [EventKind.INSTANCE_STARTED]: { color: "success" },
  [EventKind.INSTANCE_RELEASED]: { variant: SquareVariant.TERTIARY },
  [EventKind.SANDBOX_STARTED]: { color: "success" },
  [EventKind.SANDBOX_STOPPED]: { variant: SquareVariant.TERTIARY },
  [EventKind.SANDBOX_FAILED]: { color: "error" },
  [EventKind.SANDBOX_LOST]: { color: "warning" },
  [EventKind.SANDBOX_DELETED]: { variant: SquareVariant.TERTIARY },
  [EventKind.SANDBOX_BACKED_UP]: { color: "success" },
  [EventKind.HOST_JOINED]: { color: "success" },
  [EventKind.HOST_MEMORY_HIGH]: { color: "warning" },
  [EventKind.IMAGE_CACHED]: { color: "success" },
};

export const FUNCTION_EVENT_KINDS: EventKind[] = [
  EventKind.INVOCATION,
  EventKind.FUNCTION_CREATED,
  EventKind.FUNCTION_UPDATED,
  EventKind.FUNCTION_DELETED,
  EventKind.VERSION_READY,
  EventKind.VERSION_FAILED,
];

export const INSTANCE_EVENT_KINDS: EventKind[] = [
  EventKind.INSTANCE_STARTED,
  EventKind.INSTANCE_RELEASED,
];

export const SANDBOX_EVENT_KINDS: EventKind[] = [
  EventKind.SANDBOX_STARTED,
  EventKind.SANDBOX_STOPPED,
  EventKind.SANDBOX_FAILED,
  EventKind.SANDBOX_LOST,
  EventKind.SANDBOX_DELETED,
  EventKind.SANDBOX_BACKED_UP,
];

export const HOST_EVENT_KINDS: EventKind[] = [
  EventKind.HOST_JOINED,
  EventKind.HOST_MEMORY_HIGH,
  EventKind.IMAGE_CACHED,
];

export const EVENT_WORKLOAD_FILTER_TO_KINDS_MAP: Record<EventWorkloadFilter, EventKind[]> = {
  [EventWorkloadFilter.ALL]: [],
  [EventWorkloadFilter.FUNCTIONS]: [EventKind.INVOCATION, ...INSTANCE_EVENT_KINDS],
  [EventWorkloadFilter.SANDBOXES]: SANDBOX_EVENT_KINDS,
  [EventWorkloadFilter.HOST]: HOST_EVENT_KINDS,
};

export const EVENT_WORKLOAD_FILTER_OPTIONS: SelectOption<EventWorkloadFilter>[] = [
  { id: EventWorkloadFilter.ALL, label: "All workloads" },
  { id: EventWorkloadFilter.FUNCTIONS, label: "Functions" },
  { id: EventWorkloadFilter.SANDBOXES, label: "Sandboxes" },
  { id: EventWorkloadFilter.HOST, label: "Host" },
];

export const EVENTS_DEFAULT_WORKLOAD_FILTER: EventWorkloadFilter = EventWorkloadFilter.ALL;

export const EVENTS_KIND_FILTER_WIDTH = 160;
export const EVENTS_WORKLOAD_FILTER_WIDTH = 180;
export const EVENTS_HOST_FILTER_WIDTH = 140;
export const EVENTS_STATUS_FILTER_WIDTH = 160;
export const EVENTS_SEARCH_WIDTH = 280;

export const EVENTS_TABLE_COLUMN_WIDTH_STATUS = 120;
export const EVENTS_TABLE_COLUMN_WIDTH_SUBJECT = 116;
export const EVENTS_TABLE_COLUMN_WIDTH_FUNCTION = 212;
export const EVENTS_TABLE_COLUMN_WIDTH_VERSION = 110;
export const EVENTS_TABLE_COLUMN_WIDTH_FUNCTION_HOST = 90;
export const EVENTS_TABLE_COLUMN_WIDTH_DURATION = 100;
export const EVENTS_TABLE_COLUMN_WIDTH_FUNCTION_CREATED_AT = 170;
export const EVENTS_TABLE_COLUMN_MIN_WIDTH_DETAIL = 160;
export const EVENTS_TABLE_COLUMN_WIDTH_WORKLOAD = 240;
export const EVENTS_TABLE_COLUMN_WIDTH_HOST_EVENT = 240;
export const EVENTS_TABLE_COLUMN_WIDTH_HOST_CREATED_AT = 180;
export const EVENTS_TABLE_COLUMN_WIDTH_HOSTS_EVENT = 200;
export const EVENTS_TABLE_COLUMN_WIDTH_HOSTS_HOST = 120;
export const EVENTS_TABLE_COLUMN_WIDTH_HOSTS_CREATED_AT = 180;
