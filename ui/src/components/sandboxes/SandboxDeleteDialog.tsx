import type { FC } from "react";

import ConfirmDialog from "@galaxy-io/dls/modal/ConfirmDialog";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import { getSandboxLabel } from "@/components/sandboxes/utils";

interface SandboxDeleteDialogProps {
  isOpen: boolean;
  target: Sandbox | undefined;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

const SandboxDeleteDialog: FC<SandboxDeleteDialogProps> = ({
  isOpen,
  target,
  onClose,
  onConfirm,
}) => (
  <ConfirmDialog
    isOpen={isOpen}
    onOpenChange={(open) => {
      if (!open) onClose();
    }}
    onConfirm={onConfirm}
    header="Delete sandbox?"
    description="This deletes the sandbox and its disk, and cannot be undone."
    confirmValue={target ? getSandboxLabel(target) : undefined}
    label="Delete sandbox"
    isDestructive
  />
);

export default SandboxDeleteDialog;
