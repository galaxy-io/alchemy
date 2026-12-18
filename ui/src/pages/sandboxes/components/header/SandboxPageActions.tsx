import type { FC } from "react";

import { DotsThreeIcon, StopIcon, TrashIcon } from "@phosphor-icons/react";

import Button, { ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import { IconWeight } from "@galaxy-io/dls/icons/Icon";
import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import Menu, { MenuItem, MenuItemVariant } from "@galaxy-io/dls/menu/Menu";

import { type Sandbox, SandboxStatus } from "@/gen/sandboxes/v1/sandboxes_pb";

import { SANDBOX_STARTABLE_STATUSES } from "@/components/sandboxes/constants";
import { useSandboxActions } from "@/components/sandboxes/hooks/useSandboxActions";
import SandboxDeleteDialog from "@/components/sandboxes/SandboxDeleteDialog";
import SandboxStatusLabel from "@/components/sandboxes/SandboxStatusLabel";

import SandboxStartButton from "@/pages/sandboxes/components/SandboxStartButton";

import { useAlchemyNavigate } from "@/module/hooks";
import { AlchemyPath } from "@/module/paths";

import { useSandboxPendingActions } from "@/api/queries/sandboxes";

interface SandboxPageActionsProps {
  sandbox: Sandbox;
}

const SandboxPageActions: FC<SandboxPageActionsProps> = ({ sandbox }) => {
  const navigate = useAlchemyNavigate();
  const { isStopping } = useSandboxPendingActions(sandbox.id);
  const { handleStop, deleteConfirm } = useSandboxActions({
    onDeleted: () => {
      void navigate({ to: AlchemyPath.SANDBOXES, replace: true });
    },
  });

  return (
    <>
      <Flex alignItems={AlignItems.CENTER} gap={16}>
        <SandboxStatusLabel status={sandbox.status} />
        <Flex alignItems={AlignItems.CENTER} gap={8}>
          {sandbox.status === SandboxStatus.RUNNING && (
            <Button
              label="Stop"
              icon={StopIcon}
              iconWeight={IconWeight.FILL}
              variant={ButtonVariant.ERROR}
              isLoading={isStopping}
              onClick={() => handleStop(sandbox)}
            />
          )}
          {SANDBOX_STARTABLE_STATUSES.has(sandbox.status) && (
            <SandboxStartButton sandbox={sandbox} />
          )}
          <Menu
            trigger={
              <Button
                icon={DotsThreeIcon}
                ariaLabel="Sandbox actions"
                variant={ButtonVariant.SECONDARY}
              />
            }
          >
            <MenuItem
              label="Delete sandbox"
              icon={TrashIcon}
              variant={MenuItemVariant.ERROR}
              onSelect={() => deleteConfirm.handleOpen(sandbox)}
            />
          </Menu>
        </Flex>
      </Flex>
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
