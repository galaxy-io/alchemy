import { type FC, type ReactNode, useCallback, useMemo, useState } from "react";

import type { JsonValue } from "@bufbuild/protobuf";
import { Outlet } from "@tanstack/react-router";

import type { Function as AlchemyFunction } from "@/gen/functions/v1/functions_pb";
import type { Invocation } from "@/gen/functions/v1/invocations_pb";
import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import MainLayout from "@/layouts/main/MainLayout";

import CreateFunctionModal from "@/pages/functions/components/create/CreateFunctionModal";
import InvokeFunctionModal from "@/pages/functions/components/invoke/InvokeFunctionModal";
import type { InvokeFunctionModalOutputs } from "@/pages/functions/components/invoke/types";
import InvocationDrawer from "@/pages/invocations/components/drawer/InvocationDrawer";
import CreateSandboxModal from "@/pages/sandboxes/components/create/CreateSandboxModal";

import AlchemySocketProvider from "@/module/AlchemySocketProvider";
import { GALAXY_DEFAULT_PRODUCT_URLS } from "@/module/constants";
import {
  useAlchemyLayoutSearch,
  useAlchemyNavigate,
  useAlchemyReturn,
  useAlchemySearchUpdate,
} from "@/module/hooks";
import { AlchemyPath, type AlchemyReturnSearch, createAlchemyFlowSearch } from "@/module/paths";
import type { AlchemyLayoutSearch } from "@/module/schemas";
import { Flow, type GalaxyProductUrls, type GetSocketUrl } from "@/module/types";
import { getGalaxyProductOrigins, resolveAlchemyReturnUrl } from "@/module/utils";

export interface AlchemyLayoutProps {
  getSocketUrl: GetSocketUrl;
  sidebarFooter?: ReactNode;
  productUrls?: GalaxyProductUrls;
}

const AlchemyLayout: FC<AlchemyLayoutProps> = ({
  sidebarFooter,
  productUrls = GALAXY_DEFAULT_PRODUCT_URLS,
  getSocketUrl,
}) => {
  const updateSearch = useAlchemySearchUpdate<AlchemyLayoutSearch>();
  const navigate = useAlchemyNavigate();
  const returnToCaller = useAlchemyReturn();
  const {
    flow,
    functionId,
    functionVersion,
    functionName,
    functionDescription,
    runtime,
    contract,
    returnTo,
    returnLabel,
    invocationId,
    invocationAttempt,
  } = useAlchemyLayoutSearch();

  const [invokeOutputs, setInvokeOutputs] = useState<InvokeFunctionModalOutputs>({});

  const returnUrl = useMemo(() => {
    if (!returnTo) return undefined;
    const { origin } = window.location;
    return resolveAlchemyReturnUrl(returnTo, origin, getGalaxyProductOrigins(productUrls, origin));
  }, [returnTo, productUrls]);

  const handleCloseDrawer = useCallback(() => {
    void updateSearch(
      (prev) => {
        const { invocationId: _, invocationAttempt: __, ...rest } = prev;
        return rest;
      },
      { replace: true },
    );
  }, [updateSearch]);

  const handleAttemptChange = useCallback(
    (attempt: number) => {
      void updateSearch((prev) => ({ ...prev, invocationAttempt: attempt }), { replace: true });
    },
    [updateSearch],
  );

  const closeFlow = useCallback(() => {
    void updateSearch((prev) => ({ ...prev, ...createAlchemyFlowSearch() }), { replace: true });
  }, [updateSearch]);

  const handleCloseFlow = useCallback(() => {
    if (returnUrl) {
      returnToCaller(returnUrl);
      return;
    }
    closeFlow();
  }, [closeFlow, returnUrl, returnToCaller]);

  const handleFunctionCreated = useCallback(
    (result: AlchemyReturnSearch) => {
      if (returnUrl) {
        returnToCaller(returnUrl, result);
        return;
      }
      closeFlow();
      void navigate({
        to: AlchemyPath.FUNCTION_VERSIONS,
        params: { id: result.alchemyFunctionId },
        search: { version: result.alchemyFunctionVersion },
      });
    },
    [closeFlow, navigate, returnUrl, returnToCaller],
  );

  const handleSandboxCreated = useCallback(
    (id: Sandbox["id"]) => {
      void navigate({ to: AlchemyPath.SANDBOX, params: { id }, replace: true });
    },
    [navigate],
  );

  const handleInvokeStarted = useCallback(
    (startedFunctionId: AlchemyFunction["id"], startedInvocationId: Invocation["id"]) => {
      void updateSearch(
        (prev) =>
          prev.flow === Flow.INVOKE_FUNCTION && prev.functionId === startedFunctionId
            ? {
                ...prev,
                ...createAlchemyFlowSearch(),
                invocationId: startedInvocationId,
                invocationAttempt: undefined,
              }
            : prev,
        { replace: true },
      );
    },
    [updateSearch],
  );

  const handleInvokeOutput = useCallback((id: Invocation["id"], output: JsonValue | undefined) => {
    setInvokeOutputs((prev) => ({ ...prev, [id]: output }));
  }, []);

  return (
    <>
      <MainLayout sidebarFooter={sidebarFooter}>
        <AlchemySocketProvider getSocketUrl={getSocketUrl}>
          <Outlet />
        </AlchemySocketProvider>
      </MainLayout>
      <InvocationDrawer
        invocationId={invocationId}
        attempt={invocationAttempt}
        output={invocationId ? invokeOutputs[invocationId] : undefined}
        isOpen={!!invocationId}
        onClose={handleCloseDrawer}
        onAttemptChange={handleAttemptChange}
      />
      <CreateFunctionModal
        isOpen={
          flow === Flow.CREATE_FUNCTION || (flow === Flow.CREATE_FUNCTION_VERSION && !!functionId)
        }
        functionId={flow === Flow.CREATE_FUNCTION_VERSION ? functionId : undefined}
        flowSeed={{ functionName, functionDescription, runtime, contract, returnLabel }}
        onClose={handleCloseFlow}
        onCreated={handleFunctionCreated}
      />
      <CreateSandboxModal
        isOpen={flow === Flow.CREATE_SANDBOX}
        onClose={closeFlow}
        onCreated={handleSandboxCreated}
      />
      <InvokeFunctionModal
        functionId={flow === Flow.INVOKE_FUNCTION ? functionId : undefined}
        functionVersion={functionVersion}
        isOpen={flow === Flow.INVOKE_FUNCTION && !!functionId}
        onClose={closeFlow}
        onStarted={handleInvokeStarted}
        onOutput={handleInvokeOutput}
      />
    </>
  );
};

export default AlchemyLayout;
