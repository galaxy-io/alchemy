import type { FC } from "react";

import { PlayIcon } from "@phosphor-icons/react";

import Button from "@galaxy-io/dls/buttons/Button";
import { IconWeight } from "@galaxy-io/dls/icons/Icon";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import { useSandboxActions } from "@/components/sandboxes/hooks/useSandboxActions";

import { useSandboxPendingActions } from "@/api/queries/sandboxes";

interface SandboxStartButtonProps {
  sandbox: Sandbox;
}

const SandboxStartButton: FC<SandboxStartButtonProps> = ({ sandbox }) => {
  const { handleStart } = useSandboxActions();
  const { isStarting } = useSandboxPendingActions(sandbox.id);

  return (
    <Button
      label="Start"
      icon={PlayIcon}
      iconWeight={IconWeight.FILL}
      isLoading={isStarting}
      onClick={() => handleStart(sandbox)}
    />
  );
};

export default SandboxStartButton;
