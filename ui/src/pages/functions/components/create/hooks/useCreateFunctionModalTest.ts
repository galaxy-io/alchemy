import {
  useCreateFunctionModalActions,
  useCreateFunctionModalState,
} from "@/pages/functions/components/create/CreateFunctionModalProvider";
import { CREATE_FUNCTION_MODAL_TEST_ERROR_FALLBACK } from "@/pages/functions/components/create/constants";

import { useTestFunctionMutation } from "@/api/queries/function_tests";

import { getErrorMessage } from "@/utils/errors";

export const useCreateFunctionModalTest = () => {
  const { testRequest, testKey } = useCreateFunctionModalState();
  const { startTest, finishTest, failTest } = useCreateFunctionModalActions();
  const { mutateAsync: testFunction } = useTestFunctionMutation();

  if (!testRequest || testKey === undefined) return undefined;

  return () => {
    const runId = crypto.randomUUID();
    const controller = new AbortController();
    startTest({ runId, controller });
    void testFunction({ request: testRequest, signal: controller.signal }).then(
      (response) => finishTest({ runId, key: testKey, response }),
      (error: unknown) =>
        failTest({
          runId,
          key: testKey,
          error: getErrorMessage(error, CREATE_FUNCTION_MODAL_TEST_ERROR_FALLBACK),
        }),
    );
  };
};
