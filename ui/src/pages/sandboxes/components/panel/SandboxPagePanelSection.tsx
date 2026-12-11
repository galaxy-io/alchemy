import type { FC, PropsWithChildren } from "react";

import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextWeight } from "@galaxy-io/dls/text/Text";

import SandboxPagePanelRows from "@/pages/sandboxes/components/panel/SandboxPagePanelRows";

interface SandboxPagePanelSectionProps {
  label: string;
}

const SandboxPagePanelSection: FC<PropsWithChildren<SandboxPagePanelSectionProps>> = ({
  label,
  children,
}) => (
  <Flex direction={FlexDirection.COLUMN} gap={12} padding={16}>
    <Text as="h2" size={TextSize.BODY_MD} weight={TextWeight.MEDIUM}>
      {label}
    </Text>
    <SandboxPagePanelRows>{children}</SandboxPagePanelRows>
  </Flex>
);

export default SandboxPagePanelSection;
