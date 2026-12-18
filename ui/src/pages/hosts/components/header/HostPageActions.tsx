import type { FC } from "react";

import { INVOCATIONS_DEFAULT_TIMEFRAME } from "@/components/invocations/constants";
import InvocationsTimeframeToggle from "@/components/invocations/InvocationsTimeframeToggle";

import {
  useAlchemyMatchRoute,
  useAlchemySearchParamChange,
  useHostOverviewSearch,
  useHostParams,
} from "@/module/hooks";
import { AlchemyPath } from "@/module/paths";
import type { HostOverviewSearch } from "@/module/schemas";

const HostPageActions: FC = () => {
  const { id } = useHostParams();
  const { timeframe } = useHostOverviewSearch();
  const matchRoute = useAlchemyMatchRoute();
  const handleTimeframeChange = useAlchemySearchParamChange<HostOverviewSearch, "timeframe">(
    "timeframe",
    INVOCATIONS_DEFAULT_TIMEFRAME,
  );

  if (!matchRoute(AlchemyPath.HOST, { params: { id } })) {
    return null;
  }

  return <InvocationsTimeframeToggle value={timeframe} onChange={handleTimeframeChange} />;
};

export default HostPageActions;
