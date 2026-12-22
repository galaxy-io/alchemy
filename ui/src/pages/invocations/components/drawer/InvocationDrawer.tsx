import type { FC } from "react";

import type { JsonValue } from "@bufbuild/protobuf";
import { FlaskIcon, ReceiptIcon } from "@phosphor-icons/react";

import Button, { ButtonSize, ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import Drawer, { DrawerSize } from "@galaxy-io/dls/drawer/Drawer";
import ErrorLayout from "@galaxy-io/dls/layout/ErrorLayout";
import PendingLayout from "@galaxy-io/dls/layout/PendingLayout";
import CodeBlock, { CodeBlockLanguage } from "@galaxy-io/dls/text/CodeBlock";

import type { Invocation } from "@/gen/functions/v1/invocations_pb";

import InvocationLogsSplit from "@/components/invocations/InvocationLogsSplit";
import InvocationOutcome from "@/components/invocations/InvocationOutcome";

import { INVOCATION_DRAWER_STORAGE_KEY } from "@/pages/invocations/components/drawer/constants";
import InvocationDrawerFacts from "@/pages/invocations/components/drawer/InvocationDrawerFacts";
import InvocationDrawerHeader from "@/pages/invocations/components/drawer/InvocationDrawerHeader";

import { useAlchemyNavigate } from "@/module/hooks";
import { AlchemyPath } from "@/module/paths";

import { createGetInvocationInput, useGetInvocationQuery } from "@/api/queries/invocations";

import { IS_DEBUG } from "@/constants";

import { isNotFoundError } from "@/utils/errors";
import { formatJson } from "@/utils/json";

interface InvocationDrawerProps {
  invocationId?: Invocation["id"];
  attempt?: Invocation["attempts"];
  output?: JsonValue;
  isOpen: boolean;
  onClose: () => void;
  onAttemptChange: (attempt: Invocation["attempts"]) => void;
}

const InvocationDrawer: FC<InvocationDrawerProps> = ({
  invocationId,
  attempt,
  output,
  isOpen,
  onClose,
  onAttemptChange,
}) => {
  const navigate = useAlchemyNavigate();

  const { data, error, isError } = useGetInvocationQuery({
    input: createGetInvocationInput(invocationId ?? ""),
    options: { enabled: !!invocationId, retry: false },
  });
  const invocation = data?.invocation;

  const handleOpenWorkbench = (target: Invocation) => {
    void navigate({
      to: AlchemyPath.FUNCTION_WORKBENCH,
      params: { id: target.functionId },
      search: { version: target.version },
    });
  };

  const renderContent = () => {
    if (isError) {
      const isNotFound = isNotFoundError(error);
      return (
        <ErrorLayout
          icon={ReceiptIcon}
          header={isNotFound ? "Invocation not found" : "Failed to load invocation"}
          description={isNotFound ? "This invocation no longer exists" : undefined}
          detail={IS_DEBUG ? error?.message : undefined}
          actions={<Button label="Close" onClick={onClose} variant={ButtonVariant.SECONDARY} />}
        />
      );
    }

    if (!invocation) {
      return <PendingLayout />;
    }

    return (
      <InvocationLogsSplit
        id="invocation-drawer"
        storageKey={INVOCATION_DRAWER_STORAGE_KEY}
        invocationId={invocation.id}
        attempts={invocation.attempts}
        attempt={attempt}
        onAttemptChange={onAttemptChange}
      >
        <InvocationOutcome invocation={invocation} />
        {output !== undefined && (
          <CodeBlock
            label="Output"
            language={CodeBlockLanguage.JSON}
            content={formatJson(output)}
            canCopy
          />
        )}
        <InvocationDrawerFacts invocation={invocation} />
      </InvocationLogsSplit>
    );
  };

  return (
    <Drawer
      size={DrawerSize.MEDIUM}
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      hasDividers
      isFlush
      icon={ReceiptIcon}
      header={invocation ? <InvocationDrawerHeader invocationId={invocation.id} /> : "Invocation"}
      actions={
        invocation && (
          <Button
            icon={FlaskIcon}
            ariaLabel="Open in workbench"
            tooltip="Open in workbench"
            variant={ButtonVariant.TERTIARY}
            size={ButtonSize.SMALL}
            onClick={() => handleOpenWorkbench(invocation)}
          />
        )
      }
    >
      {renderContent()}
    </Drawer>
  );
};

export default InvocationDrawer;
