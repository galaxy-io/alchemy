import { useInfiniteQuery, useSuspenseInfiniteQuery } from "@connectrpc/connect-query";

import { FunctionsService } from "@/gen/functions/v1/service_pb";

import { EVENTS_REFETCH_INTERVAL } from "@/api/queries/constants";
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
