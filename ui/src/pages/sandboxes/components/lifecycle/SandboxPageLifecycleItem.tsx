import type { FC, ReactNode } from "react";

import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";

interface SandboxPageLifecycleItemProps {
  label: string;
  value: ReactNode;
}

const SandboxPageLifecycleItem: FC<SandboxPageLifecycleItemProps> = ({ label, value }) => (
  <Flex alignItems={AlignItems.CENTER} gap={8} shrink={0}>
    <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY}>
      {label}
    </Text>
    {value}
  </Flex>
);

export default SandboxPageLifecycleItem;
