import type { FC } from "react";

import { useOverlaySession } from "@galaxy-io/dls/hooks/useOverlaySession";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import CreateSandboxModalContent from "@/pages/sandboxes/components/create/CreateSandboxModalContent";

interface CreateSandboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (id: Sandbox["id"]) => void;
}

const CreateSandboxModal: FC<CreateSandboxModalProps> = ({ isOpen, onClose, onCreated }) => {
  const session = useOverlaySession(isOpen);

  return (
    <CreateSandboxModalContent
      key={session}
      isOpen={isOpen}
      onClose={onClose}
      onCreated={onCreated}
    />
  );
};

export default CreateSandboxModal;
