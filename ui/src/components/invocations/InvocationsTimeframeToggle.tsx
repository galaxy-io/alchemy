import type { FC } from "react";

import ToggleInput, {
  type ToggleInputSize,
  type ToggleOption,
} from "@galaxy-io/dls/inputs/ToggleInput";

import {
  INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP,
  INVOCATIONS_TIMEFRAMES,
} from "@/components/invocations/constants";
import type { InvocationsTimeframe } from "@/components/invocations/types";

const INVOCATIONS_TIMEFRAME_OPTIONS: ToggleOption<InvocationsTimeframe>[] =
  INVOCATIONS_TIMEFRAMES.map((timeframe) => ({
    id: timeframe,
    label: INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP[timeframe].label,
  }));

interface InvocationsTimeframeToggleProps {
  value: InvocationsTimeframe;
  onChange: (timeframe: InvocationsTimeframe) => void;
  size?: ToggleInputSize;
}

const InvocationsTimeframeToggle: FC<InvocationsTimeframeToggleProps> = ({
  value,
  onChange,
  size,
}) => (
  <ToggleInput
    ariaLabel="Timeframe"
    size={size}
    options={INVOCATIONS_TIMEFRAME_OPTIONS}
    value={value}
    onChange={onChange}
  />
);

export default InvocationsTimeframeToggle;
