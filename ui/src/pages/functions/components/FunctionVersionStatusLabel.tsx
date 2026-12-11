import type { FC } from "react";

import type { FunctionVersion } from "@/gen/functions/v1/functions_pb";

import StatusLabel from "@/components/StatusLabel";

import {
  FUNCTION_VERSION_STATUS_TO_LABEL_MAP,
  FUNCTION_VERSION_STATUS_TO_TONE_MAP,
} from "@/pages/functions/constants";

interface FunctionVersionStatusLabelProps {
  status: FunctionVersion["status"];
  message?: FunctionVersion["statusMessage"];
}

const FunctionVersionStatusLabel: FC<FunctionVersionStatusLabelProps> = ({ status, message }) => (
  <StatusLabel
    tone={FUNCTION_VERSION_STATUS_TO_TONE_MAP[status]}
    label={FUNCTION_VERSION_STATUS_TO_LABEL_MAP[status]}
    reason={message || undefined}
  />
);

export default FunctionVersionStatusLabel;
