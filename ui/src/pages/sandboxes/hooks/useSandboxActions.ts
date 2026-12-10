import { create } from "@bufbuild/protobuf";

import { ToastVariant } from "@galaxy-io/dls/toast/Toast";
import { useToast } from "@galaxy-io/dls/toast/useToast";

import {
  DeleteSandboxRequestSchema,
  type Sandbox,
  StartSandboxRequestSchema,
  StopSandboxRequestSchema,
} from "@/gen/sandboxes/v1/sandboxes_pb";

import {
  useDeleteSandboxMutation,
  useStartSandboxMutation,
  useStopSandboxMutation,
} from "@/api/queries/sandboxes";

import { useConfirm } from "@/hooks/useConfirm";

import { getErrorMessage } from "@/utils/errors";

interface UseSandboxActionsInput {
  onDeleted?: (sandbox: Sandbox) => void;
}

export const useSandboxActions = ({ onDeleted }: UseSandboxActionsInput = {}) => {
  const { toast } = useToast();
  const { mutate: startSandbox, isPending: isStarting } = useStartSandboxMutation();
  const { mutate: stopSandbox, isPending: isStopping } = useStopSandboxMutation();
  const { mutate: deleteSandbox } = useDeleteSandboxMutation();

  const deleteConfirm = useConfirm<Sandbox>({
    entityLabel: "Sandbox",
    onConfirm: (deleted, { onSuccess, onError }) =>
      deleteSandbox(create(DeleteSandboxRequestSchema, { id: deleted.id }), {
        onSuccess,
        onError,
      }),
    onConfirmed: onDeleted,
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

  return { handleStart, handleStop, isStarting, isStopping, deleteConfirm };
};
