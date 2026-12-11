import type { FC } from "react";

import DescriptionList, { DescriptionListSize } from "@galaxy-io/dls/lists/DescriptionList";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import SandboxPagePanelSection from "@/pages/sandboxes/components/panel/SandboxPagePanelSection";
import SandboxPagePanelValue from "@/pages/sandboxes/components/panel/SandboxPagePanelValue";

interface SandboxPagePanelEnvironmentProps {
  env: Sandbox["env"];
}

const SandboxPagePanelEnvironment: FC<SandboxPagePanelEnvironmentProps> = ({ env }) => (
  <SandboxPagePanelSection label="Environment">
    <DescriptionList
      size={DescriptionListSize.SMALL}
      isValueTrailing
      hasDividers
      items={Object.entries(env)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([label, value]) => ({
          label,
          value: <SandboxPagePanelValue value={value} />,
        }))}
    />
  </SandboxPagePanelSection>
);

export default SandboxPagePanelEnvironment;
