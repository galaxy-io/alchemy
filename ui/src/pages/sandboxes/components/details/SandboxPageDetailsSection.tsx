import type { FC, PropsWithChildren } from "react";

import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";

interface SandboxPageDetailsSectionProps {
  label: string;
}

const SandboxPageDetailsSection: FC<PropsWithChildren<SandboxPageDetailsSectionProps>> = ({
  label,
  children,
}) => (
  <Flex direction={FlexDirection.COLUMN} gap={12} padding={16}>
    <Text as="h2" size={TextSize.BODY_SM} variant={TextVariant.TERTIARY}>
      {label}
    </Text>
    {children}
  </Flex>
);

export default SandboxPageDetailsSection;
