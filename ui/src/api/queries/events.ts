import { createClient } from "@connectrpc/connect";
import {
  useInfiniteQuery,
  useSuspenseInfiniteQuery,
  useTransport,
} from "@connectrpc/connect-query";
import { type UseMutationOptions, useMutation } from "@tanstack/react-query";

import type { Event } from "@/gen/functions/v1/events_pb";
import { FunctionsService } from "@/gen/functions/v1/service_pb";

import {
  EVENTS_EXPORT_MAX_ROWS,
  EVENTS_EXPORT_PAGE_SIZE,
  EVENTS_REFETCH_INTERVAL,
} from "@/api/queries/constants";
import type { EventsExport } from "@/api/queries/types";
import { getNextPageParam, INITIAL_PAGE_PARAM, type InfiniteQueryInput } from "@/api/utils";

type ListEventsInput = InfiniteQueryInput<typeof FunctionsService.method.listEvents.input>;

export const useListEventsInfiniteQuery = ({ input }: { input: ListEventsInput }) => {
  return useInfiniteQuery(
    FunctionsService.method.listEvents,
    { ...input, pagination: INITIAL_PAGE_PARAM },
    {
      pageParamKey: "pagination",
      getNextPageParam,
      refetchInterval: EVENTS_REFETCH_INTERVAL,
    },
  );
};

export const useSuspenseListEventsInfiniteQuery = ({ input }: { input: ListEventsInput }) => {
  return useSuspenseInfiniteQuery(
    FunctionsService.method.listEvents,
    { ...input, pagination: INITIAL_PAGE_PARAM },
    {
      pageParamKey: "pagination",
      getNextPageParam,
      refetchInterval: EVENTS_REFETCH_INTERVAL,
    },
  );
};

export const useExportEventsMutation = (
  options: UseMutationOptions<EventsExport, Error, ListEventsInput> = {},
) => {
  const transport = useTransport();
  return useMutation({
    ...options,
    mutationFn: async (input: ListEventsInput) => {
      const client = createClient(FunctionsService, transport);
      const events = new Map<Event["id"], Event>();
      let cursor: string | undefined;
      do {
        const page = await client.listEvents({
          ...input,
          pagination: { pageSize: EVENTS_EXPORT_PAGE_SIZE, cursor },
        });
        for (const event of page.events) {
          events.set(event.id, event);
        }
        cursor = page.pagination?.nextCursor || undefined;
      } while (cursor && events.size < EVENTS_EXPORT_MAX_ROWS);
      return { events: [...events.values()], isTruncated: cursor !== undefined };
    },
  });
};
