import type { FC } from "react";

import EmptyLayout from "@galaxy-io/dls/layout/EmptyLayout";

import { type Sandbox, SandboxStatus } from "@/gen/sandboxes/v1/sandboxes_pb";

import { SANDBOX_STARTABLE_STATUSES } from "@/components/sandboxes/constants";

import SandboxStartButton from "@/pages/sandboxes/components/SandboxStartButton";
import SandboxPageTerminalEmptyGraphic from "@/pages/sandboxes/components/terminal/SandboxPageTerminalEmptyGraphic";
import SandboxPageTerminalSession from "@/pages/sandboxes/components/terminal/SandboxPageTerminalSession";

import { useSandboxPendingActions } from "@/api/queries/sandboxes";

interface SandboxPageTerminalProps {
  sandbox: Sandbox;
}

const SandboxPageTerminal: FC<SandboxPageTerminalProps> = ({ sandbox }) => {
  const { isStarting } = useSandboxPendingActions(sandbox.id);

  if (sandbox.status === SandboxStatus.RUNNING) {
    return <SandboxPageTerminalSession key={sandbox.id} sandboxId={sandbox.id} />;
  }

  return (
    <EmptyLayout
      graphic={<SandboxPageTerminalEmptyGraphic />}
      header={
        isStarting || sandbox.status === SandboxStatus.STARTING
          ? "Sandbox is starting…"
          : "Sandbox is not running"
      }
      actions={
        SANDBOX_STARTABLE_STATUSES.has(sandbox.status) && <SandboxStartButton sandbox={sandbox} />
      }
    />
  );
};

export default SandboxPageTerminal;
