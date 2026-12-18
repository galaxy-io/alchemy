import type { FC, ReactNode } from "react";

import Flex, { FlexDirection, JustifyContent } from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";
import { FontFamily } from "@galaxy-io/dls/theme/enums";

interface HostsCardFooterStatProps {
  label: string;
  value: string;
  children: ReactNode;
}

const HostsCardFooterStat: FC<HostsCardFooterStatProps> = ({ label, value, children }) => (
  <Flex direction={FlexDirection.COLUMN} gap={4} minWidth={0}>
    <Flex justifyContent={JustifyContent.SPACE_BETWEEN} gap={8}>
      <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY}>
        {label}
      </Text>
      <Text size={TextSize.BODY_MD} family={FontFamily.MONO} isTabular>
        {value}
      </Text>
    </Flex>
    {children}
  </Flex>
);

export default HostsCardFooterStat;
