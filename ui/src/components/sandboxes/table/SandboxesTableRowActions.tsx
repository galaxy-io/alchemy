import type { FC } from "react";

import { PlayIcon, StopIcon, TrashIcon } from "@phosphor-icons/react";

import { MenuItem } from "@galaxy-io/dls/menu/Menu";

import { type Sandbox, SandboxStatus } from "@/gen/sandboxes/v1/sandboxes_pb";

import { SANDBOX_STARTABLE_STATUSES } from "@/components/sandboxes/constants";

interface SandboxesTableRowActionsProps {
  sandbox: Sandbox;
  onStart: (sandbox: Sandbox) => void;
  onStop: (sandbox: Sandbox) => void;
  onDelete: (sandbox: Sandbox) => void;
}

const SandboxesTableRowActions: FC<SandboxesTableRowActionsProps> = ({
  sandbox,
  onStart,
  onStop,
  onDelete,
}) => (
  <>
    {SANDBOX_STARTABLE_STATUSES.has(sandbox.status) && (
      <MenuItem label="Start" icon={PlayIcon} onSelect={() => onStart(sandbox)} />
    )}
    {sandbox.status === SandboxStatus.RUNNING && (
      <MenuItem label="Stop" icon={StopIcon} onSelect={() => onStop(sandbox)} />
    )}
    <MenuItem label="Delete" icon={TrashIcon} onSelect={() => onDelete(sandbox)} />
  </>
);

export default SandboxesTableRowActions;
