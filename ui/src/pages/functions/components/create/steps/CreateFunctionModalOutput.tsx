import type { FC } from "react";

import { match } from "ts-pattern";

import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";

import FunctionContractCanvas from "@/pages/functions/components/contract/FunctionContractCanvas";
import { useCreateFunctionModalState } from "@/pages/functions/components/create/CreateFunctionModalProvider";
import CreateFunctionModalContractArrowFields from "@/pages/functions/components/create/steps/components/CreateFunctionModalContractArrowFields";
import CreateFunctionModalContractSchemaEditor from "@/pages/functions/components/create/steps/components/CreateFunctionModalContractSchemaEditor";
import CreateFunctionModalInputSignature from "@/pages/functions/components/create/steps/components/CreateFunctionModalInputSignature";
import { FunctionContractSide } from "@/pages/functions/types";

const CreateFunctionModalOutput: FC = () => {
  const { contractKind } = useCreateFunctionModalState();

  return (
    <Flex direction={FlexDirection.COLUMN} grow={1} minHeight={0}>
      <FunctionContractCanvas
        input={<CreateFunctionModalInputSignature />}
        output={match(contractKind)
          .with("jsonSchema", () => (
            <CreateFunctionModalContractSchemaEditor side={FunctionContractSide.OUTPUT} />
          ))
          .with("arrow", () => (
            <CreateFunctionModalContractArrowFields side={FunctionContractSide.OUTPUT} />
          ))
          .exhaustive()}
      />
    </Flex>
  );
};

export default CreateFunctionModalOutput;
