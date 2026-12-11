import {
  INVOCATIONS_MINUTE_MS,
  INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP,
} from "@/components/invocations/constants";
import type { InvocationsTimeframe } from "@/components/invocations/types";

import { useNow } from "@/hooks/useNow";

export const useInvocationsTimeframeSince = (timeframe: InvocationsTimeframe) =>
  BigInt(useNow(INVOCATIONS_MINUTE_MS) - INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP[timeframe].durationMs);
