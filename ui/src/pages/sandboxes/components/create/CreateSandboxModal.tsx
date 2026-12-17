import type { FC } from "react";

import { useOverlaySession } from "@galaxy-io/dls/hooks/useOverlaySession";

import CreateSandboxModalContent from "@/pages/sandboxes/components/create/CreateSandboxModalContent";

interface CreateSandboxModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CreateSandboxModal: FC<CreateSandboxModalProps> = ({ isOpen, onClose }) => {
  const session = useOverlaySession(isOpen);

  return <CreateSandboxModalContent key={session} isOpen={isOpen} onClose={onClose} />;
};

export default CreateSandboxModal;
