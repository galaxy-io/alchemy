import type { FC } from "react";

import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import SandboxPageLifecycle from "@/pages/sandboxes/components/lifecycle/SandboxPageLifecycle";
import SandboxPageTerminal from "@/pages/sandboxes/components/terminal/SandboxPageTerminal";

interface SandboxPageTerminalColumnProps {
  sandbox: Sandbox;
}

const SandboxPageTerminalColumn: FC<SandboxPageTerminalColumnProps> = ({ sandbox }) => (
  <Flex direction={FlexDirection.COLUMN} height="100%" minHeight={0}>
    <Flex direction={FlexDirection.COLUMN} grow={1} minHeight={0}>
      <SandboxPageTerminal sandbox={sandbox} />
    </Flex>
    <SandboxPageLifecycle sandbox={sandbox} />
  </Flex>
);

export default SandboxPageTerminalColumn;
