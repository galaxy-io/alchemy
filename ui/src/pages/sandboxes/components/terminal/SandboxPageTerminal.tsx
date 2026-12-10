import type { FC } from "react";

import { TerminalWindowIcon } from "@phosphor-icons/react";

import EmptyLayout from "@galaxy-io/dls/layout/EmptyLayout";

import { type Sandbox, SandboxStatus } from "@/gen/sandboxes/v1/sandboxes_pb";

import SandboxPageTerminalSession from "@/pages/sandboxes/components/terminal/SandboxPageTerminalSession";

interface SandboxPageTerminalProps {
  sandbox: Sandbox;
}

const SandboxPageTerminal: FC<SandboxPageTerminalProps> = ({ sandbox }) =>
  sandbox.status === SandboxStatus.RUNNING ? (
    <SandboxPageTerminalSession key={sandbox.id} sandboxId={sandbox.id} />
  ) : (
    <EmptyLayout
      icon={TerminalWindowIcon}
      header="Sandbox is not running"
      description="Start it to open a shell"
    />
  );

export default SandboxPageTerminal;
