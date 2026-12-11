import type { FC } from "react";

import Divider from "@galaxy-io/dls/layout/Divider";
import Flex, { FlexDirection, FlexVariant } from "@galaxy-io/dls/layout/Flex";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import SandboxPagePanelDetails from "@/pages/sandboxes/components/panel/SandboxPagePanelDetails";
import SandboxPagePanelEnvironment from "@/pages/sandboxes/components/panel/SandboxPagePanelEnvironment";
import SandboxPageUsage from "@/pages/sandboxes/components/panel/SandboxPageUsage";

interface SandboxPagePanelProps {
  sandbox: Sandbox;
}

const SandboxPagePanel: FC<SandboxPagePanelProps> = ({ sandbox }) => (
  <Flex
    direction={FlexDirection.COLUMN}
    variant={FlexVariant.PRIMARY}
    height="100%"
    overflow="auto"
  >
    <SandboxPagePanelDetails sandbox={sandbox} />
    {Object.keys(sandbox.env).length > 0 && (
      <>
        <Divider />
        <SandboxPagePanelEnvironment env={sandbox.env} />
      </>
    )}
    <Divider />
    <SandboxPageUsage sandbox={sandbox} />
  </Flex>
);

export default SandboxPagePanel;
