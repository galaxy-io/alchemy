import { type FC, useMemo, useState } from "react";

import type { JsonValue } from "@bufbuild/protobuf";
import { PlayIcon } from "@phosphor-icons/react";

import Button, { ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import CodeEditor, { CodeEditorLanguage } from "@galaxy-io/dls/editor/CodeEditor";
import { IconWeight } from "@galaxy-io/dls/icons/Icon";
import ErrorLayout, { ErrorLayoutSize } from "@galaxy-io/dls/layout/ErrorLayout";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import PendingLayout from "@galaxy-io/dls/layout/PendingLayout";
import Modal, { ModalSize } from "@galaxy-io/dls/modal/Modal";
import { ToastVariant } from "@galaxy-io/dls/toast/Toast";
import { useToast } from "@galaxy-io/dls/toast/useToast";

import {
  type Function as AlchemyFunction,
  type FunctionVersion,
  FunctionVersionStatus,
} from "@/gen/functions/v1/functions_pb";
import type { Invocation } from "@/gen/functions/v1/invocations_pb";

import { getFunctionCurrentVersion } from "@/components/functions/utils";

import FunctionContractIsland from "@/pages/functions/components/contract/FunctionContractIsland";
import FunctionCodeEditorFrame from "@/pages/functions/components/FunctionCodeEditorFrame";
import {
  INVOKE_FUNCTION_MODAL_BODY_HEIGHT,
  INVOKE_FUNCTION_MODAL_EDITOR_EXTENSIONS,
  INVOKE_FUNCTION_MODAL_HOT_KEYS,
} from "@/pages/functions/components/invoke/constants";
import { useInvokeFunctionModalRun } from "@/pages/functions/components/invoke/hooks/useInvokeFunctionModalRun";
import InvokeFunctionModalSummary from "@/pages/functions/components/invoke/InvokeFunctionModalSummary";
import {
  createInvokeFunctionModalInput,
  decodeInvokeFunctionModalOutput,
  encodeInvokeFunctionModalInput,
  getInvokeFunctionModalArrowSchema,
  getInvokeFunctionModalInputError,
} from "@/pages/functions/components/invoke/utils";
import { FUNCTION_CONTRACT_KIND_TO_LABEL_MAP } from "@/pages/functions/constants";

import { createGetFunctionInput, useGetFunctionQuery } from "@/api/queries/functions";

import { getErrorMessage } from "@/utils/errors";
import { formatJson, parseJson } from "@/utils/json";

interface InvokeFunctionModalProps {
  functionId?: AlchemyFunction["id"];
  functionVersion?: FunctionVersion["version"];
  isOpen: boolean;
  onClose: () => void;
  onStarted: (functionId: AlchemyFunction["id"], invocationId: Invocation["id"]) => void;
  onOutput: (invocationId: Invocation["id"], output: JsonValue | undefined) => void;
}

const InvokeFunctionModal: FC<InvokeFunctionModalProps> = ({
  functionId = "",
  functionVersion,
  isOpen,
  onClose,
  onStarted,
  onOutput,
}) => {
  const { toast } = useToast();
  const { run, isStarting } = useInvokeFunctionModalRun();
  const { data, isError } = useGetFunctionQuery({
    input: createGetFunctionInput(functionId),
    options: { enabled: !!functionId },
  });
  const [inputs, setInputs] = useState<Record<AlchemyFunction["id"], string>>({});

  const alchemyFunction = data?.function;
  const version =
    alchemyFunction?.versions.find((candidate) => candidate.version === functionVersion) ??
    (alchemyFunction && getFunctionCurrentVersion(alchemyFunction));
  const contract = version?.spec?.contract;
  const arrowSchema = useMemo(() => getInvokeFunctionModalArrowSchema(contract), [contract]);
  const input =
    inputs[functionId] ?? formatJson(createInvokeFunctionModalInput(contract, arrowSchema));
  const parsed = parseJson(input);
  const inputError = parsed.error ?? getInvokeFunctionModalInputError(parsed.value, arrowSchema);
  const isReady = version?.status === FunctionVersionStatus.READY;
  const canRun = isReady && !inputError && !isStarting;

  const handleRunFailed = (error: unknown, fallback: string) =>
    toast({
      header: "Run failed",
      description: getErrorMessage(error, fallback),
      variant: ToastVariant.ERROR,
    });

  const handleRun = () => {
    if (!canRun || parsed.value === undefined) return;
    let encoded: Uint8Array;
    try {
      encoded = encodeInvokeFunctionModalInput(parsed.value, arrowSchema);
    } catch (error) {
      handleRunFailed(error, "The rows do not match the input schema");
      return;
    }
    void run(
      { functionId, version: version.version, input: encoded },
      {
        onStarted: (invocationId) => onStarted(functionId, invocationId),
        onFinished: ({ invocationId, result }) => {
          if (result.case !== "output") return;
          onOutput(invocationId, decodeInvokeFunctionModalOutput(result.value, contract));
        },
        onStartFailed: (error) => handleRunFailed(error, "Failed to invoke function"),
      },
    );
  };

  const renderContent = () => {
    if (alchemyFunction && version) {
      return (
        <>
          <InvokeFunctionModalSummary alchemyFunction={alchemyFunction} version={version} />
          <FunctionContractIsland
            label="Input"
            caption={contract?.kind.case && FUNCTION_CONTRACT_KIND_TO_LABEL_MAP[contract.kind.case]}
            error={inputError}
          >
            <FunctionCodeEditorFrame>
              <CodeEditor
                ariaLabel="Input"
                language={CodeEditorLanguage.JSON}
                value={input}
                onChange={(text) => setInputs((prev) => ({ ...prev, [functionId]: text }))}
                extensions={INVOKE_FUNCTION_MODAL_EDITOR_EXTENSIONS}
                isError={!!inputError}
                isGhost
                hasLineNumbers
              />
            </FunctionCodeEditorFrame>
          </FunctionContractIsland>
        </>
      );
    }

    if (isError || data) {
      return <ErrorLayout size={ErrorLayoutSize.SMALL} header="Failed to load function" />;
    }

    return <PendingLayout />;
  };

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      size={ModalSize.LARGE}
      header="Invoke function"
      hasDividers
      footer={
        <>
          <Button
            label={isStarting ? "Close" : "Cancel"}
            variant={ButtonVariant.SECONDARY}
            onClick={onClose}
          />
          <Button
            label="Run"
            icon={PlayIcon}
            iconWeight={IconWeight.FILL}
            isDisabled={!canRun}
            isLoading={isStarting}
            tooltip={version && !isReady ? "Only a ready version can run" : undefined}
            hotKeys={INVOKE_FUNCTION_MODAL_HOT_KEYS}
            shouldBindHotKey
            onClick={handleRun}
          />
        </>
      }
    >
      <Flex direction={FlexDirection.COLUMN} gap={12} height={INVOKE_FUNCTION_MODAL_BODY_HEIGHT}>
        {renderContent()}
      </Flex>
    </Modal>
  );
};

export default InvokeFunctionModal;
