import { createClient } from "@connectrpc/connect";
import { useTransport } from "@connectrpc/connect-query";
import { useMutation } from "@tanstack/react-query";

import { FunctionsService } from "@/gen/functions/v1/service_pb";
import type { TestFunctionRequest } from "@/gen/functions/v1/tests_pb";

interface TestFunctionVariables {
  request: TestFunctionRequest;
  signal: AbortSignal;
}

export const useTestFunctionMutation = () => {
  const transport = useTransport();

  return useMutation({
    mutationFn: ({ request, signal }: TestFunctionVariables) =>
      createClient(FunctionsService, transport).testFunction(request, { signal }),
  });
};
