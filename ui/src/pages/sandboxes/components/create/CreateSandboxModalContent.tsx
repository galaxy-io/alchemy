import { type FC, useState } from "react";

import { create } from "@bufbuild/protobuf";

import Button, { ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import SelectInput from "@galaxy-io/dls/inputs/SelectInput";
import SliderInput from "@galaxy-io/dls/inputs/SliderInput";
import TextInput from "@galaxy-io/dls/inputs/TextInput";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import Modal from "@galaxy-io/dls/modal/Modal";
import { Radius } from "@galaxy-io/dls/theme/enums";
import { ToastVariant } from "@galaxy-io/dls/toast/Toast";
import { useToast } from "@galaxy-io/dls/toast/useToast";

import { CreateSandboxRequestSchema, type Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import {
  CREATE_SANDBOX_MODAL_DEFAULT_STATE,
  CREATE_SANDBOX_MODAL_DISK_GIB_MAX,
  CREATE_SANDBOX_MODAL_DISK_GIB_MIN,
  CREATE_SANDBOX_MODAL_DISK_SLIDER_MARKS,
  CREATE_SANDBOX_MODAL_IDLE_OPTIONS,
  CREATE_SANDBOX_MODAL_IDLE_TO_TIMEOUT_MS_MAP,
  CREATE_SANDBOX_MODAL_MEMORY_MIB_MAX,
  CREATE_SANDBOX_MODAL_MEMORY_MIB_MIN,
  CREATE_SANDBOX_MODAL_MEMORY_MIB_STEP,
  CREATE_SANDBOX_MODAL_MEMORY_SLIDER_MARKS,
  CREATE_SANDBOX_MODAL_VCPUS_MAX,
  CREATE_SANDBOX_MODAL_VCPUS_MIN,
  CREATE_SANDBOX_MODAL_VCPUS_SLIDER_MARKS,
} from "@/pages/sandboxes/components/create/constants";
import type { CreateSandboxModalState } from "@/pages/sandboxes/components/create/types";
import {
  formatCreateSandboxModalDisk,
  getCreateSandboxModalDiskMib,
} from "@/pages/sandboxes/components/create/utils";
import SandboxNetworkToggle from "@/pages/sandboxes/components/SandboxNetworkToggle";

import { ALCHEMY_SANDBOX_CREATE_TITLE } from "@/module/constants";

import { useCreateSandboxMutation } from "@/api/queries/sandboxes";

import { getErrorMessage } from "@/utils/errors";
import { formatMemory } from "@/utils/format";

interface CreateSandboxModalContentProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (id: Sandbox["id"]) => void;
}

const CreateSandboxModalContent: FC<CreateSandboxModalContentProps> = ({
  isOpen,
  onClose,
  onCreated,
}) => {
  const { toast } = useToast();
  const { mutate: createSandbox, isPending: isCreating } = useCreateSandboxMutation();

  const [state, setState] = useState<CreateSandboxModalState>(CREATE_SANDBOX_MODAL_DEFAULT_STATE);

  const handleChange = (patch: Partial<CreateSandboxModalState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  };

  const handleCreate = () => {
    createSandbox(
      create(CreateSandboxRequestSchema, {
        name: state.name.trim(),
        image: state.image.trim(),
        resources: { vcpus: state.vcpus, memoryMib: state.memoryMib },
        diskMib: getCreateSandboxModalDiskMib(state.diskGib),
        network: state.network,
        idleTimeoutMs: CREATE_SANDBOX_MODAL_IDLE_TO_TIMEOUT_MS_MAP[state.idle],
      }),
      {
        onSuccess: ({ sandbox }) => {
          if (!sandbox) return;
          toast({ header: "Sandbox starting", variant: ToastVariant.SUCCESS });
          onCreated(sandbox.id);
        },
        onError: (error) => {
          toast({
            header: "Create failed",
            description: getErrorMessage(error, "Failed to create sandbox"),
            variant: ToastVariant.ERROR,
          });
        },
      },
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      header={ALCHEMY_SANDBOX_CREATE_TITLE}
      isDismissable={!isCreating}
      footer={
        <>
          <Button
            label="Cancel"
            variant={ButtonVariant.SECONDARY}
            isDisabled={isCreating}
            onClick={onClose}
          />
          <Button label="Create" isLoading={isCreating} onClick={handleCreate} />
        </>
      }
    >
      <Flex direction={FlexDirection.COLUMN} gap={12}>
        <TextInput
          label="Name"
          placeholder="Enter sandbox name..."
          value={state.name}
          onChange={(name) => handleChange({ name })}
          fillWidth
          autoFocus
        />
        <TextInput
          label="Image"
          labelTooltip="Any OCI image with the commands you run. Empty uses the default sandbox image"
          placeholder="Default sandbox image"
          value={state.image}
          onChange={(image) => handleChange({ image })}
          fillWidth
        />
        <Flex hasBorder radius={Radius.LG} padding={12}>
          <SliderInput
            hasValueTooltip
            label="vCPUs"
            min={CREATE_SANDBOX_MODAL_VCPUS_MIN}
            max={CREATE_SANDBOX_MODAL_VCPUS_MAX}
            step={1}
            marks={CREATE_SANDBOX_MODAL_VCPUS_SLIDER_MARKS}
            value={state.vcpus}
            onChange={(vcpus) => handleChange({ vcpus })}
            fillWidth
          />
        </Flex>
        <Flex hasBorder radius={Radius.LG} padding={12}>
          <SliderInput
            hasValueTooltip
            label="Memory"
            min={CREATE_SANDBOX_MODAL_MEMORY_MIB_MIN}
            max={CREATE_SANDBOX_MODAL_MEMORY_MIB_MAX}
            step={CREATE_SANDBOX_MODAL_MEMORY_MIB_STEP}
            marks={CREATE_SANDBOX_MODAL_MEMORY_SLIDER_MARKS}
            formatValue={formatMemory}
            value={state.memoryMib}
            onChange={(memoryMib) => handleChange({ memoryMib })}
            fillWidth
          />
        </Flex>
        <Flex hasBorder radius={Radius.LG} padding={12}>
          <SliderInput
            hasValueTooltip
            label="Disk"
            min={CREATE_SANDBOX_MODAL_DISK_GIB_MIN}
            max={CREATE_SANDBOX_MODAL_DISK_GIB_MAX}
            step={1}
            marks={CREATE_SANDBOX_MODAL_DISK_SLIDER_MARKS}
            formatValue={formatCreateSandboxModalDisk}
            value={state.diskGib}
            onChange={(diskGib) => handleChange({ diskGib })}
            fillWidth
          />
        </Flex>
        <SandboxNetworkToggle
          network={state.network}
          onChange={(network) => handleChange({ network })}
        />
        <SelectInput
          label="Stop when idle"
          labelTooltip="Idle means no command running, nothing typed and quiet CPUs. The disk is kept"
          options={CREATE_SANDBOX_MODAL_IDLE_OPTIONS}
          value={state.idle}
          onChange={(idle) => {
            if (idle) handleChange({ idle });
          }}
          fillWidth
        />
      </Flex>
    </Modal>
  );
};

export default CreateSandboxModalContent;
