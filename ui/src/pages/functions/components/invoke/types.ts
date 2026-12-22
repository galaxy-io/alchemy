import type { JsonValue } from "@bufbuild/protobuf";

import type { Invocation, InvokeResponse } from "@/gen/functions/v1/invocations_pb";

export interface InvokeFunctionModalRunHandlers {
  onStarted: (invocationId: Invocation["id"]) => void;
  onFinished: (response: InvokeResponse) => void;
  onStartFailed: (error: unknown) => void;
}

export type InvokeFunctionModalOutputs = Record<Invocation["id"], JsonValue | undefined>;
