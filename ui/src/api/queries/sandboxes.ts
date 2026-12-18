import { useCallback } from "react";

import { create, isMessage } from "@bufbuild/protobuf";
import { createClient, type Transport } from "@connectrpc/connect";
import {
  createConnectQueryKey,
  type UseMutationOptions,
  useMutation,
  useQuery,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
  useTransport,
} from "@connectrpc/connect-query";
import {
  useMutationState,
  useQueryClient,
  useSuspenseQuery as useSuspenseClientQuery,
} from "@tanstack/react-query";

import {
  type GetSandboxRequest,
  GetSandboxRequestSchema,
  type ListSandboxesRequest,
  ListSandboxesRequestSchema,
  type Sandbox,
  StartSandboxRequestSchema,
  StopSandboxRequestSchema,
} from "@/gen/sandboxes/v1/sandboxes_pb";
import { SandboxesService } from "@/gen/sandboxes/v1/service_pb";

import type { ListSearchParams } from "@/module/schemas";

import {
  HOST_SANDBOXES_PAGE_SIZE,
  SANDBOX_START_MUTATION_KEY,
  SANDBOX_STOP_MUTATION_KEY,
  SANDBOXES_REFETCH_INTERVAL,
} from "@/api/queries/constants";
import { createListHostsQueryKey } from "@/api/queries/hosts";
import { createQueryTimeseriesQueryKey } from "@/api/queries/metrics";
import {
  createListSearchInput,
  getNextPageParam,
  INITIAL_PAGE_PARAM,
  type InfiniteQueryInput,
} from "@/api/utils";

export const createListSandboxesInput = (search: ListSearchParams, host = "") => ({
  ...createListSearchInput(search),
  host,
});

export const createHostSandboxesInput = (host: Sandbox["host"]) =>
  create(ListSandboxesRequestSchema, {
    host,
    pagination: { pageSize: HOST_SANDBOXES_PAGE_SIZE },
  });

export const createListSandboxesQueryKey = (
  input?: ListSandboxesRequest,
  transport?: Transport,
) => {
  return createConnectQueryKey({
    schema: SandboxesService.method.listSandboxes,
    input,
    transport,
    cardinality: undefined,
  });
};

export const useListSandboxesQuery = ({ input }: { input: ListSandboxesRequest }) => {
  return useQuery(SandboxesService.method.listSandboxes, input, {
    refetchInterval: SANDBOXES_REFETCH_INTERVAL,
  });
};

export const useSuspenseAllSandboxesQuery = (host: Sandbox["host"] = "") => {
  const transport = useTransport();
  return useSuspenseClientQuery({
    queryKey: createConnectQueryKey({
      schema: SandboxesService.method.listSandboxes,
      input: createHostSandboxesInput(host),
      transport,
      cardinality: "finite",
    }),
    queryFn: async ({ signal }) => {
      const client = createClient(SandboxesService, transport);
      const sandboxes = new Map<Sandbox["id"], Sandbox>();
      let cursor: string | undefined;
      do {
        const page = await client.listSandboxes(
          { host, pagination: { pageSize: HOST_SANDBOXES_PAGE_SIZE, cursor } },
          { signal },
        );
        for (const sandbox of page.sandboxes) {
          sandboxes.set(sandbox.id, sandbox);
        }
        cursor = page.pagination?.nextCursor || undefined;
      } while (cursor);
      return [...sandboxes.values()];
    },
    refetchInterval: SANDBOXES_REFETCH_INTERVAL,
  });
};

export const useSuspenseListSandboxesInfiniteQuery = ({
  input,
}: {
  input?: InfiniteQueryInput<typeof SandboxesService.method.listSandboxes.input>;
} = {}) => {
  return useSuspenseInfiniteQuery(
    SandboxesService.method.listSandboxes,
    { ...input, pagination: INITIAL_PAGE_PARAM },
    {
      pageParamKey: "pagination",
      getNextPageParam,
      refetchInterval: SANDBOXES_REFETCH_INTERVAL,
    },
  );
};

export const createGetSandboxInput = (id: Sandbox["id"]) => create(GetSandboxRequestSchema, { id });

export const createGetSandboxQueryKey = (input?: GetSandboxRequest, transport?: Transport) => {
  return createConnectQueryKey({
    schema: SandboxesService.method.getSandbox,
    input,
    transport,
    cardinality: "finite",
  });
};

export const useSuspenseGetSandboxQuery = ({ input }: { input: GetSandboxRequest }) => {
  return useSuspenseQuery(SandboxesService.method.getSandbox, input, {
    refetchInterval: SANDBOXES_REFETCH_INTERVAL,
  });
};

export const useRefreshSandboxesQueries = () => {
  const queryClient = useQueryClient();
  const transport = useTransport();

  return useCallback(() => {
    for (const queryKey of [
      createListSandboxesQueryKey(undefined, transport),
      createListHostsQueryKey(undefined, transport),
      createQueryTimeseriesQueryKey(undefined, transport),
    ]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  }, [queryClient, transport]);
};

const useSandboxesInvalidate = () => {
  const queryClient = useQueryClient();
  const transport = useTransport();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: createListSandboxesQueryKey(undefined, transport),
      }),
      queryClient.invalidateQueries({ queryKey: createGetSandboxQueryKey(undefined, transport) }),
    ]);
};

export const useCreateSandboxMutation = (
  options: UseMutationOptions<
    typeof SandboxesService.method.createSandbox.input,
    typeof SandboxesService.method.createSandbox.output
  > = {},
) => {
  const invalidate = useSandboxesInvalidate();
  return useMutation(SandboxesService.method.createSandbox, {
    ...options,
    onSettled: (...args) => {
      void invalidate();
      return options.onSettled?.(...args);
    },
  });
};

export const useStartSandboxMutation = (
  options: UseMutationOptions<
    typeof SandboxesService.method.startSandbox.input,
    typeof SandboxesService.method.startSandbox.output
  > = {},
) => {
  const invalidate = useSandboxesInvalidate();
  return useMutation(SandboxesService.method.startSandbox, {
    ...options,
    mutationKey: SANDBOX_START_MUTATION_KEY,
    onSettled: async (...args) => {
      await invalidate();
      return options.onSettled?.(...args);
    },
  });
};

export const useStopSandboxMutation = (
  options: UseMutationOptions<
    typeof SandboxesService.method.stopSandbox.input,
    typeof SandboxesService.method.stopSandbox.output
  > = {},
) => {
  const invalidate = useSandboxesInvalidate();
  return useMutation(SandboxesService.method.stopSandbox, {
    ...options,
    mutationKey: SANDBOX_STOP_MUTATION_KEY,
    onSettled: async (...args) => {
      await invalidate();
      return options.onSettled?.(...args);
    },
  });
};

export const useDeleteSandboxMutation = (
  options: UseMutationOptions<
    typeof SandboxesService.method.deleteSandbox.input,
    typeof SandboxesService.method.deleteSandbox.output
  > = {},
) => {
  const invalidate = useSandboxesInvalidate();
  return useMutation(SandboxesService.method.deleteSandbox, {
    ...options,
    onSettled: (...args) => {
      void invalidate();
      return options.onSettled?.(...args);
    },
  });
};

export const useSandboxPendingActions = (id: Sandbox["id"]) => {
  const isStarting = useMutationState({
    filters: { mutationKey: SANDBOX_START_MUTATION_KEY, status: "pending" },
    select: (mutation) => mutation.state.variables,
  }).some((variables) => isMessage(variables, StartSandboxRequestSchema) && variables.id === id);
  const isStopping = useMutationState({
    filters: { mutationKey: SANDBOX_STOP_MUTATION_KEY, status: "pending" },
    select: (mutation) => mutation.state.variables,
  }).some((variables) => isMessage(variables, StopSandboxRequestSchema) && variables.id === id);

  return { isStarting, isStopping };
};
