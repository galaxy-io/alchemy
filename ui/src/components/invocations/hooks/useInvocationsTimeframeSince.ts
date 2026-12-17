import { useNow } from "@galaxy-io/dls/hooks/useNow";

import {
  INVOCATIONS_MINUTE_MS,
  INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP,
} from "@/components/invocations/constants";
import type { InvocationsTimeframe } from "@/components/invocations/types";

export const useInvocationsTimeframeSince = (timeframe: InvocationsTimeframe) =>
  BigInt(useNow(INVOCATIONS_MINUTE_MS) - INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP[timeframe].durationMs);
