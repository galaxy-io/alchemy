import type { FC } from "react";

import { ArrowsClockwiseIcon } from "@phosphor-icons/react";

import Button, { ButtonVariant } from "@galaxy-io/dls/buttons/Button";

import { INVOCATIONS_DEFAULT_TIMEFRAME } from "@/components/invocations/constants";
import InvocationsTimeframeToggle from "@/components/invocations/InvocationsTimeframeToggle";

import { useAlchemySearchParamChange, useHostsSearch } from "@/module/hooks";
import type { HostsSearch } from "@/module/schemas";

import { useRefreshHostsQueries } from "@/api/queries/hosts";

const HostsPageActions: FC = () => {
  const refresh = useRefreshHostsQueries();
  const { timeframe } = useHostsSearch();

  const handleTimeframeChange = useAlchemySearchParamChange<HostsSearch, "timeframe">(
    "timeframe",
    INVOCATIONS_DEFAULT_TIMEFRAME,
  );

  return (
    <>
      <InvocationsTimeframeToggle value={timeframe} onChange={handleTimeframeChange} />
      <Button
        icon={ArrowsClockwiseIcon}
        variant={ButtonVariant.SECONDARY}
        ariaLabel="Refresh"
        tooltip="Refresh"
        onClick={refresh}
      />
    </>
  );
};

export default HostsPageActions;
