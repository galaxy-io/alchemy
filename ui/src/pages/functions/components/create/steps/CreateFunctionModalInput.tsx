import type { FC } from "react";

import { match } from "ts-pattern";

import Alert from "@galaxy-io/dls/feedback/Alert";
import ToggleInput, { ToggleInputSize, type ToggleOption } from "@galaxy-io/dls/inputs/ToggleInput";
import Divider from "@galaxy-io/dls/layout/Divider";
import Flex, { AlignItems, FlexDirection } from "@galaxy-io/dls/layout/Flex";

import { FUNCTION_CONTRACT_CANVAS_INSET } from "@/pages/functions/components/contract/constants";
import {
  useCreateFunctionModalActions,
  useCreateFunctionModalState,
} from "@/pages/functions/components/create/CreateFunctionModalProvider";
import {
  CREATE_FUNCTION_MODAL_CONTRACT_KINDS,
  CREATE_FUNCTION_MODAL_INPUT_CALLER_NOTE,
} from "@/pages/functions/components/create/constants";
import CreateFunctionModalContractArrowFields from "@/pages/functions/components/create/steps/components/CreateFunctionModalContractArrowFields";
import CreateFunctionModalContractSchemaEditor from "@/pages/functions/components/create/steps/components/CreateFunctionModalContractSchemaEditor";
import CreateFunctionModalInputSignature from "@/pages/functions/components/create/steps/components/CreateFunctionModalInputSignature";
import { FUNCTION_CONTRACT_KIND_TO_LABEL_MAP } from "@/pages/functions/constants";
import type { FunctionContractKind } from "@/pages/functions/types";
import { FunctionContractSide } from "@/pages/functions/types";

const CREATE_FUNCTION_MODAL_CONTRACT_KIND_OPTIONS: ToggleOption<FunctionContractKind>[] =
  CREATE_FUNCTION_MODAL_CONTRACT_KINDS.map((kind) => ({
    id: kind,
    label: FUNCTION_CONTRACT_KIND_TO_LABEL_MAP[kind],
  }));

const CreateFunctionModalInput: FC = () => {
  const { contractKind, contractCaller } = useCreateFunctionModalState();
  const { setContractKind } = useCreateFunctionModalActions();

  const renderHeader = () =>
    contractCaller === undefined ? (
      <>
        <Flex padding={[8, 12]} shrink={0}>
          <ToggleInput
            ariaLabel="Contract kind"
            size={ToggleInputSize.SMALL}
            options={CREATE_FUNCTION_MODAL_CONTRACT_KIND_OPTIONS}
            value={contractKind}
            onChange={setContractKind}
          />
        </Flex>
        <Divider />
      </>
    ) : (
      <Alert isBanner header={`Input set by ${contractCaller}`}>
        {CREATE_FUNCTION_MODAL_INPUT_CALLER_NOTE}
      </Alert>
    );

  const renderInput = () =>
    contractCaller === undefined ? (
      match(contractKind)
        .with("jsonSchema", () => (
          <CreateFunctionModalContractSchemaEditor side={FunctionContractSide.INPUT} />
        ))
        .with("arrow", () => (
          <CreateFunctionModalContractArrowFields side={FunctionContractSide.INPUT} />
        ))
        .exhaustive()
    ) : (
      <CreateFunctionModalInputSignature />
    );

  return (
    <Flex direction={FlexDirection.COLUMN} grow={1} minHeight={0}>
      {renderHeader()}
      <Flex
        alignItems={AlignItems.STRETCH}
        grow={1}
        minHeight={0}
        padding={FUNCTION_CONTRACT_CANVAS_INSET}
        fillWidth
      >
        {renderInput()}
      </Flex>
    </Flex>
  );
};

export default CreateFunctionModalInput;
