import type { FC } from "react";

import { ArrowClockwiseIcon } from "@phosphor-icons/react";
import { match } from "ts-pattern";

import Button, { ButtonSize, ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import Alert, { AlertVariant } from "@galaxy-io/dls/feedback/Alert";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import Terminal from "@galaxy-io/dls/terminal/Terminal";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import { useSandboxShell } from "@/pages/sandboxes/hooks/useSandboxShell";
import { SandboxShellStatus } from "@/pages/sandboxes/types";

interface SandboxPageTerminalSessionProps {
  sandboxId: Sandbox["id"];
}

const SandboxPageTerminalSession: FC<SandboxPageTerminalSessionProps> = ({ sandboxId }) => {
  const { handleRef, state, handleData, handleResize, handleReconnect } =
    useSandboxShell(sandboxId);

  const reconnect = (
    <Button
      label="Reconnect"
      icon={ArrowClockwiseIcon}
      variant={ButtonVariant.SECONDARY}
      size={ButtonSize.SMALL}
      onClick={handleReconnect}
    />
  );

  return (
    <Flex direction={FlexDirection.COLUMN} height="100%" minHeight={0} minWidth={0}>
      {match(state)
        .with({ status: SandboxShellStatus.CLOSED }, ({ exitCode }) => (
          <Alert
            isBanner
            variant={AlertVariant.PRIMARY}
            header={
              exitCode === undefined ? "Session ended" : `Session ended with exit code ${exitCode}`
            }
            actions={reconnect}
          />
        ))
        .with({ status: SandboxShellStatus.FAILED }, ({ message }) => (
          <Alert
            isBanner
            variant={AlertVariant.ERROR}
            header="Shell disconnected"
            actions={reconnect}
            isTruncated
          >
            {message}
          </Alert>
        ))
        .otherwise(() => null)}
      <Flex grow={1} basis={0} minHeight={0}>
        <Terminal
          ariaLabel="Sandbox shell"
          handleRef={handleRef}
          isReadOnly={state.status !== SandboxShellStatus.OPEN}
          onData={handleData}
          onResize={handleResize}
        />
      </Flex>
    </Flex>
  );
};

export default SandboxPageTerminalSession;
