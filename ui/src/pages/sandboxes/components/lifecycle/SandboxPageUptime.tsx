import type { FC } from "react";

import { useNow } from "@galaxy-io/dls/hooks/useNow";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import SandboxPageDurationChip from "@/pages/sandboxes/components/lifecycle/SandboxPageDurationChip";
import { SANDBOX_UPTIME_TICK_INTERVAL } from "@/pages/sandboxes/constants";

interface SandboxPageUptimeProps {
  startedAt: Sandbox["startedAt"];
}

const SandboxPageUptime: FC<SandboxPageUptimeProps> = ({ startedAt }) => {
  const now = useNow(SANDBOX_UPTIME_TICK_INTERVAL);

  return <SandboxPageDurationChip millis={now - Number(startedAt)} />;
};

export default SandboxPageUptime;
