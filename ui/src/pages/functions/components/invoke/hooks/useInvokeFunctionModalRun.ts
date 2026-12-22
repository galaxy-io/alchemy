import { useState } from "react";

import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";

import {
  type Invocation,
  type InvokeRequest,
  InvokeRequestSchema,
} from "@/gen/functions/v1/invocations_pb";

import type { InvokeFunctionModalRunHandlers } from "@/pages/functions/components/invoke/types";
import {
  createInvokeFunctionModalIdempotencyKey,
  waitForInvokeFunctionModalLookup,
} from "@/pages/functions/components/invoke/utils";

import { useFindInvocationByIdempotencyKey, useInvokeMutation } from "@/api/queries/invocations";

export const useInvokeFunctionModalRun = () => {
  const { mutateAsync: invoke } = useInvokeMutation();
  const findInvocation = useFindInvocationByIdempotencyKey();
  const [isStarting, setIsStarting] = useState(false);

  const run = async (
    { functionId, version, input }: Pick<InvokeRequest, "functionId" | "version" | "input">,
    { onStarted, onFinished, onStartFailed }: InvokeFunctionModalRunHandlers,
  ) => {
    const idempotencyKey = createInvokeFunctionModalIdempotencyKey();
    const lookup = new AbortController();
    let hasStarted = false;

    const handleStarted = (invocationId: Invocation["id"]) => {
      if (hasStarted) return;
      hasStarted = true;
      setIsStarting(false);
      onStarted(invocationId);
    };

    const startWhileRunning = async () => {
      await waitForInvokeFunctionModalLookup();
      if (lookup.signal.aborted) return;
      const invocationId = await findInvocation(functionId, idempotencyKey, lookup.signal);
      if (invocationId && !lookup.signal.aborted) handleStarted(invocationId);
    };

    const invokeOnce = async () => {
      try {
        return await invoke(
          create(InvokeRequestSchema, { functionId, version, input, idempotencyKey }),
        );
      } catch (error) {
        const isKeyRefused = ConnectError.from(error).code === Code.FailedPrecondition;
        if (hasStarted || !isKeyRefused) throw error;
        return invoke(create(InvokeRequestSchema, { functionId, version, input }));
      }
    };

    setIsStarting(true);
    startWhileRunning().catch(() => undefined);
    try {
      const response = await invokeOnce();
      handleStarted(response.invocationId);
      onFinished(response);
    } catch (error) {
      if (!hasStarted) {
        setIsStarting(false);
        onStartFailed(error);
      }
    } finally {
      lookup.abort();
    }
  };

  return { run, isStarting };
};
