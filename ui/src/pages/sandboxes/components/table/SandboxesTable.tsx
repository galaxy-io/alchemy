import type { FC } from "react";

import { create } from "@bufbuild/protobuf";
import { TerminalWindowIcon } from "@phosphor-icons/react";

import EmptyLayout from "@galaxy-io/dls/layout/EmptyLayout";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import ConfirmDialog from "@galaxy-io/dls/modal/ConfirmDialog";
import InfiniteTable from "@galaxy-io/dls/table/InfiniteTable";
import { ToastVariant } from "@galaxy-io/dls/toast/Toast";
import { useToast } from "@galaxy-io/dls/toast/useToast";

import {
  DeleteSandboxRequestSchema,
  type Sandbox,
  StartSandboxRequestSchema,
  StopSandboxRequestSchema,
} from "@/gen/sandboxes/v1/sandboxes_pb";

import { SANDBOXES_TABLE_COLUMNS } from "@/pages/sandboxes/components/table/constants";
import SandboxesTableRowActions from "@/pages/sandboxes/components/table/SandboxesTableRowActions";
import { getSandboxLabel } from "@/pages/sandboxes/utils";

import {
  useDeleteSandboxMutation,
  useStartSandboxMutation,
  useStopSandboxMutation,
} from "@/api/queries/sandboxes";

import { useConfirm } from "@/hooks/useConfirm";

import { getErrorMessage } from "@/utils/errors";

interface SandboxesTableProps {
  sandboxes: Sandbox[];
  onEndReached?: () => void;
}

const SandboxesTable: FC<SandboxesTableProps> = ({ sandboxes, onEndReached }) => {
  const { toast } = useToast();
  const { mutate: startSandbox } = useStartSandboxMutation();
  const { mutate: stopSandbox } = useStopSandboxMutation();
  const { mutate: deleteSandbox } = useDeleteSandboxMutation();

  const { handleOpen, isOpen, target, handleClose, handleConfirm } = useConfirm<Sandbox>({
    entityLabel: "Sandbox",
    onConfirm: (deleted, { onSuccess, onError }) =>
      deleteSandbox(create(DeleteSandboxRequestSchema, { id: deleted.id }), {
        onSuccess,
        onError,
      }),
  });

  const handleStart = (sandbox: Sandbox) => {
    startSandbox(create(StartSandboxRequestSchema, { id: sandbox.id }), {
      onSuccess: () => {
        toast({ header: "Sandbox started", variant: ToastVariant.SUCCESS });
      },
      onError: (error) => {
        toast({
          header: "Start failed",
          description: getErrorMessage(error, "Failed to start sandbox"),
          variant: ToastVariant.ERROR,
        });
      },
    });
  };

  const handleStop = (sandbox: Sandbox) => {
    stopSandbox(create(StopSandboxRequestSchema, { id: sandbox.id }), {
      onSuccess: () => {
        toast({ header: "Sandbox stopped", variant: ToastVariant.SUCCESS });
      },
      onError: (error) => {
        toast({
          header: "Stop failed",
          description: getErrorMessage(error, "Failed to stop sandbox"),
          variant: ToastVariant.ERROR,
        });
      },
    });
  };

  return (
    <>
      <Flex direction={FlexDirection.COLUMN} grow={1} basis={0} minHeight={0} fillWidth>
        <InfiniteTable<Sandbox>
          ariaLabel="Sandboxes"
          columns={SANDBOXES_TABLE_COLUMNS}
          data={sandboxes}
          getRowId={(sandbox) => sandbox.id}
          onEndReached={onEndReached}
          rowActions={(sandbox) => (
            <SandboxesTableRowActions
              sandbox={sandbox}
              onStart={handleStart}
              onStop={handleStop}
              onDelete={handleOpen}
            />
          )}
          emptyState={<EmptyLayout icon={TerminalWindowIcon} header="No sandboxes" />}
        />
      </Flex>
      <ConfirmDialog
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!open) handleClose();
        }}
        onConfirm={handleConfirm}
        header="Delete sandbox?"
        description="This deletes the sandbox and its disk, and cannot be undone."
        confirmValue={target ? getSandboxLabel(target) : undefined}
        label="Delete sandbox"
        isDestructive
      />
    </>
  );
};

export default SandboxesTable;
