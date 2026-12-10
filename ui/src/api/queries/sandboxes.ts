import { useMemo } from "react";

import { create } from "@bufbuild/protobuf";
import { createClient, type Transport } from "@connectrpc/connect";
import {
  createConnectQueryKey,
  type UseMutationOptions,
  useMutation,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
  useTransport,
} from "@connectrpc/connect-query";
import { useQueryClient } from "@tanstack/react-query";

import {
  type GetSandboxRequest,
  GetSandboxRequestSchema,
  type ListSandboxesRequest,
  type Sandbox,
} from "@/gen/sandboxes/v1/sandboxes_pb";
import { SandboxesService } from "@/gen/sandboxes/v1/service_pb";

import type { ListSearchParams } from "@/module/schemas";

import { SANDBOXES_REFETCH_INTERVAL } from "@/api/queries/constants";
import {
  createListSearchInput,
  getNextPageParam,
  INITIAL_PAGE_PARAM,
  type InfiniteQueryInput,
} from "@/api/utils";

export const createListSandboxesInput = (search: ListSearchParams) => createListSearchInput(search);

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

const useSandboxesInvalidate = () => {
  const queryClient = useQueryClient();
  const transport = useTransport();
  return () => {
    void queryClient.invalidateQueries({
      queryKey: createListSandboxesQueryKey(undefined, transport),
    });
    void queryClient.invalidateQueries({
      queryKey: createGetSandboxQueryKey(undefined, transport),
    });
  };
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
      invalidate();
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
    onSettled: (...args) => {
      invalidate();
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
    onSettled: (...args) => {
      invalidate();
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
      invalidate();
      return options.onSettled?.(...args);
    },
  });
};

export const useSandboxesClient = () => {
  const transport = useTransport();
  return useMemo(() => createClient(SandboxesService, transport), [transport]);
};
