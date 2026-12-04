import type { FC } from "react";

import { PlayIcon } from "@phosphor-icons/react";
import { match } from "ts-pattern";

import Button, { ButtonSize, ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import Divider from "@galaxy-io/dls/layout/Divider";
import Flex, { AlignItems, FlexDirection, JustifyContent } from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";

import FunctionContractCanvas from "@/pages/functions/components/contract/FunctionContractCanvas";
import { useCreateFunctionModalState } from "@/pages/functions/components/create/CreateFunctionModalProvider";
import {
  CREATE_FUNCTION_MODAL_CONTRACT_KIND_TO_TEST_NOTE_MAP,
  CREATE_FUNCTION_MODAL_TEST_LABEL,
} from "@/pages/functions/components/create/constants";
import { useCreateFunctionModalTest } from "@/pages/functions/components/create/hooks/useCreateFunctionModalTest";
import CreateFunctionModalContractArrowFields from "@/pages/functions/components/create/steps/components/CreateFunctionModalContractArrowFields";
import CreateFunctionModalContractSchemaEditor from "@/pages/functions/components/create/steps/components/CreateFunctionModalContractSchemaEditor";
import CreateFunctionModalInputSignature from "@/pages/functions/components/create/steps/components/CreateFunctionModalInputSignature";
import CreateFunctionModalTestInput from "@/pages/functions/components/create/steps/components/CreateFunctionModalTestInput";
import CreateFunctionModalTestResult from "@/pages/functions/components/create/steps/components/CreateFunctionModalTestResult";
import { CreateFunctionModalTestStatus } from "@/pages/functions/components/create/types";
import { FunctionContractSide } from "@/pages/functions/types";

const CreateFunctionModalOutput: FC = () => {
  const { contractKind, test } = useCreateFunctionModalState();
  const runTest = useCreateFunctionModalTest();

  return (
    <Flex direction={FlexDirection.COLUMN} grow={1} minHeight={0}>
      <Flex
        alignItems={AlignItems.CENTER}
        justifyContent={JustifyContent.SPACE_BETWEEN}
        gap={12}
        padding={[8, 12]}
        shrink={0}
      >
        <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY}>
          {CREATE_FUNCTION_MODAL_CONTRACT_KIND_TO_TEST_NOTE_MAP[contractKind]}
        </Text>
        <Button
          label={CREATE_FUNCTION_MODAL_TEST_LABEL}
          icon={PlayIcon}
          size={ButtonSize.SMALL}
          variant={ButtonVariant.SECONDARY}
          isLoading={test.status === CreateFunctionModalTestStatus.RUNNING}
          isDisabled={!runTest}
          onClick={runTest}
        />
      </Flex>
      <Divider />
      <FunctionContractCanvas
        input={match(contractKind)
          .with("jsonSchema", () => <CreateFunctionModalTestInput />)
          .with("arrow", () => <CreateFunctionModalInputSignature />)
          .exhaustive()}
        output={match(contractKind)
          .with("jsonSchema", () => (
            <CreateFunctionModalContractSchemaEditor side={FunctionContractSide.OUTPUT} />
          ))
          .with("arrow", () => (
            <CreateFunctionModalContractArrowFields side={FunctionContractSide.OUTPUT} />
          ))
          .exhaustive()}
      />
      <CreateFunctionModalTestResult />
    </Flex>
  );
};

export default CreateFunctionModalOutput;
