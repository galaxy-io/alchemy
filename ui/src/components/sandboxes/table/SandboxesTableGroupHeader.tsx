import type { FC } from "react";

import Chip, { ChipSize, ChipVariant } from "@galaxy-io/dls/chips/Chip";
import Divider from "@galaxy-io/dls/layout/Divider";
import Flex, { AlignItems, FlexDirection, FlexVariant } from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";

import { SANDBOXES_TABLE_GROUP_HEADER_HEIGHT } from "@/components/sandboxes/table/constants";

import { formatCount } from "@/utils/format";

interface SandboxesTableGroupHeaderProps {
  label: string;
  count: number;
  hasDivider: boolean;
}

const SandboxesTableGroupHeader: FC<SandboxesTableGroupHeaderProps> = ({
  label,
  count,
  hasDivider,
}) => (
  <Flex direction={FlexDirection.COLUMN} shrink={0} fillWidth>
    {hasDivider && <Divider />}
    <Flex
      variant={FlexVariant.PRIMARY}
      alignItems={AlignItems.CENTER}
      gap={8}
      padding={[0, 16]}
      height={SANDBOXES_TABLE_GROUP_HEADER_HEIGHT}
    >
      <Text size={TextSize.BODY_SM} variant={TextVariant.SECONDARY}>
        {label}
      </Text>
      <Chip label={formatCount(count)} variant={ChipVariant.TERTIARY} size={ChipSize.SMALL} />
    </Flex>
    <Divider />
  </Flex>
);

export default SandboxesTableGroupHeader;
