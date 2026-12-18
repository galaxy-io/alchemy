import type { Event } from "@/gen/functions/v1/events_pb";

export interface InvocationLogs {
  lines: string[];
  offset: number;
}

export interface EventsExport {
  events: Event[];
  isTruncated: boolean;
}
