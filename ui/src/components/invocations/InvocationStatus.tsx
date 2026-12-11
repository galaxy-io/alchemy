import type { FC } from "react";

import type { Invocation } from "@/gen/functions/v1/invocations_pb";

import {
  INVOCATION_STATUS_TO_LABEL_MAP,
  INVOCATION_STATUS_TO_TONE_MAP,
} from "@/components/invocations/constants";
import StatusLabel from "@/components/StatusLabel";

interface InvocationStatusProps {
  invocation: Pick<Invocation, "status" | "error" | "platformError">;
}

const InvocationStatus: FC<InvocationStatusProps> = ({ invocation }) => (
  <StatusLabel
    tone={INVOCATION_STATUS_TO_TONE_MAP[invocation.status]}
    label={INVOCATION_STATUS_TO_LABEL_MAP[invocation.status]}
    reason={invocation.platformError || invocation.error?.message || undefined}
  />
);

export default InvocationStatus;
