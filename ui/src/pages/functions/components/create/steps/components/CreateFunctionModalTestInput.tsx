import type { FC } from "react";

import CodeEditor, { CodeEditorLanguage } from "@galaxy-io/dls/editor/CodeEditor";

import FunctionContractIsland from "@/pages/functions/components/contract/FunctionContractIsland";
import {
  useCreateFunctionModalActions,
  useCreateFunctionModalState,
} from "@/pages/functions/components/create/CreateFunctionModalProvider";
import {
  CREATE_FUNCTION_MODAL_TEST_INPUT_CAPTION,
  CREATE_FUNCTION_MODAL_TEST_INPUT_LABEL,
} from "@/pages/functions/components/create/constants";
import FunctionCodeEditorFrame from "@/pages/functions/components/FunctionCodeEditorFrame";

const CreateFunctionModalTestInput: FC = () => {
  const { testInput, testInputError } = useCreateFunctionModalState();
  const { setTestInput } = useCreateFunctionModalActions();

  return (
    <FunctionContractIsland
      label={CREATE_FUNCTION_MODAL_TEST_INPUT_LABEL}
      caption={CREATE_FUNCTION_MODAL_TEST_INPUT_CAPTION}
      error={testInputError}
    >
      <FunctionCodeEditorFrame>
        <CodeEditor
          ariaLabel={CREATE_FUNCTION_MODAL_TEST_INPUT_LABEL}
          language={CodeEditorLanguage.JSON}
          value={testInput}
          onChange={setTestInput}
          isGhost
          hasLineNumbers
          isError={!!testInputError}
        />
      </FunctionCodeEditorFrame>
    </FunctionContractIsland>
  );
};

export default CreateFunctionModalTestInput;
