import { useCallback } from "react";

import { create } from "@bufbuild/protobuf";
import type { Transport } from "@connectrpc/connect";
import {
  createConnectQueryKey,
  useQuery,
  useSuspenseQuery,
  useTransport,
} from "@connectrpc/connect-query";
import { useQueryClient } from "@tanstack/react-query";

import {
  type GetHostRequest,
  GetHostRequestSchema,
  type Host,
  type ListHostsRequest,
  ListHostsRequestSchema,
} from "@/gen/functions/v1/host_pb";
import { FunctionsService } from "@/gen/functions/v1/service_pb";

import { HOSTS_REFETCH_INTERVAL } from "@/api/queries/constants";
import { createQueryTimeseriesQueryKey } from "@/api/queries/metrics";

const LIST_HOSTS_INPUT = create(ListHostsRequestSchema);

export const createListHostsQueryKey = (input?: ListHostsRequest, transport?: Transport) => {
  return createConnectQueryKey({
    schema: FunctionsService.method.listHosts,
    input,
    transport,
    cardinality: "finite",
  });
};

export const useListHostsQuery = () => {
  return useQuery(FunctionsService.method.listHosts, LIST_HOSTS_INPUT, {
    refetchInterval: HOSTS_REFETCH_INTERVAL,
  });
};

export const useSuspenseListHostsQuery = () => {
  return useSuspenseQuery(FunctionsService.method.listHosts, LIST_HOSTS_INPUT, {
    refetchInterval: HOSTS_REFETCH_INTERVAL,
  });
};

export const createGetHostInput = (hostname: Host["hostname"]) =>
  create(GetHostRequestSchema, { hostname });

export const createGetHostQueryKey = (input?: GetHostRequest, transport?: Transport) => {
  return createConnectQueryKey({
    schema: FunctionsService.method.getHost,
    input,
    transport,
    cardinality: "finite",
  });
};

export const useSuspenseGetHostQuery = ({ input }: { input: GetHostRequest }) => {
  return useSuspenseQuery(FunctionsService.method.getHost, input, {
    refetchInterval: HOSTS_REFETCH_INTERVAL,
  });
};

export const useRefreshHostsQueries = () => {
  const queryClient = useQueryClient();
  const transport = useTransport();

  return useCallback(() => {
    for (const queryKey of [
      createListHostsQueryKey(undefined, transport),
      createQueryTimeseriesQueryKey(undefined, transport),
    ]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  }, [queryClient, transport]);
};
