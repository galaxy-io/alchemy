import type { FC } from "react";

import { useCreateFunctionModalState } from "@/pages/functions/components/create/CreateFunctionModalProvider";
import { CREATE_FUNCTION_MODAL_CONTRACT_SIDE_TO_LABEL_MAP } from "@/pages/functions/components/create/constants";
import FunctionContractSignature from "@/pages/functions/contract/FunctionContractSignature";
import { FunctionContractSide } from "@/pages/functions/types";

const CreateFunctionModalInputSignature: FC = () => {
  const { inputContract } = useCreateFunctionModalState();
  const contract = inputContract?.kind;

  if (!contract?.case) return null;

  return (
    <FunctionContractSignature
      label={CREATE_FUNCTION_MODAL_CONTRACT_SIDE_TO_LABEL_MAP[FunctionContractSide.INPUT]}
      side={FunctionContractSide.INPUT}
      contract={contract}
    />
  );
};

export default CreateFunctionModalInputSignature;
