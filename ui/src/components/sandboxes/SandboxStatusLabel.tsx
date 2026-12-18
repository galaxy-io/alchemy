import type { FC } from "react";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import StatusLabel from "@/components/StatusLabel";
import {
  SANDBOX_STATUS_TO_LABEL_MAP,
  SANDBOX_STATUS_TO_TONE_MAP,
} from "@/components/sandboxes/constants";

interface SandboxStatusLabelProps {
  status: Sandbox["status"];
  message?: Sandbox["statusMessage"];
}

const SandboxStatusLabel: FC<SandboxStatusLabelProps> = ({ status, message }) => (
  <StatusLabel
    tone={SANDBOX_STATUS_TO_TONE_MAP[status]}
    label={SANDBOX_STATUS_TO_LABEL_MAP[status]}
    reason={message || undefined}
  />
);

export default SandboxStatusLabel;
