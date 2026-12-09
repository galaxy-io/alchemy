import type { FC } from "react";

import { PlayIcon, StopIcon, TrashIcon } from "@phosphor-icons/react";

import Button, { ButtonSize, ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import { IconWeight } from "@galaxy-io/dls/icons/Icon";

import { type Sandbox, SandboxStatus } from "@/gen/sandboxes/v1/sandboxes_pb";

import SandboxDeleteDialog from "@/pages/sandboxes/components/SandboxDeleteDialog";
import { SANDBOX_STARTABLE_STATUSES } from "@/pages/sandboxes/constants";
import { useSandboxActions } from "@/pages/sandboxes/hooks/useSandboxActions";

import { useAlchemyNavigate } from "@/module/hooks";
import { AlchemyPath } from "@/module/paths";

interface SandboxPageActionsProps {
  sandbox: Sandbox;
}

const SandboxPageActions: FC<SandboxPageActionsProps> = ({ sandbox }) => {
  const navigate = useAlchemyNavigate();
  const { handleStart, handleStop, isStarting, isStopping, deleteConfirm } = useSandboxActions({
    onDeleted: () => {
      void navigate({ to: AlchemyPath.SANDBOXES, replace: true });
    },
  });

  return (
    <>
      <Button
        icon={TrashIcon}
        ariaLabel="Delete sandbox"
        tooltip="Delete sandbox"
        variant={ButtonVariant.TERTIARY}
        size={ButtonSize.SMALL}
        onClick={() => deleteConfirm.handleOpen(sandbox)}
      />
      {sandbox.status === SandboxStatus.RUNNING && (
        <Button
          label="Stop"
          icon={StopIcon}
          iconWeight={IconWeight.FILL}
          variant={ButtonVariant.SECONDARY}
          size={ButtonSize.SMALL}
          isLoading={isStopping}
          onClick={() => handleStop(sandbox)}
        />
      )}
      {SANDBOX_STARTABLE_STATUSES.has(sandbox.status) && (
        <Button
          label="Start"
          icon={PlayIcon}
          iconWeight={IconWeight.FILL}
          size={ButtonSize.SMALL}
          isLoading={isStarting}
          onClick={() => handleStart(sandbox)}
        />
      )}
      <SandboxDeleteDialog
        isOpen={deleteConfirm.isOpen}
        target={deleteConfirm.target}
        onClose={deleteConfirm.handleClose}
        onConfirm={deleteConfirm.handleConfirm}
      />
    </>
  );
};

export default SandboxPageActions;
