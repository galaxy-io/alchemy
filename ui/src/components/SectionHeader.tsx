import type { FC, ReactNode } from "react";

import Chip, { ChipSize, ChipVariant } from "@galaxy-io/dls/chips/Chip";
import Divider from "@galaxy-io/dls/layout/Divider";
import Flex, {
  AlignItems,
  FlexDirection,
  FlexVariant,
  JustifyContent,
} from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextWeight } from "@galaxy-io/dls/text/Text";

import { formatCount } from "@/utils/format";

const SECTION_HEADER_HEIGHT = 40;

interface SectionHeaderProps {
  label: string;
  count?: number;
  actions?: ReactNode;
}

const SectionHeader: FC<SectionHeaderProps> = ({ label, count, actions }) => (
  <Flex direction={FlexDirection.COLUMN} shrink={0} fillWidth>
    <Divider />
    <Flex
      variant={FlexVariant.PRIMARY}
      alignItems={AlignItems.CENTER}
      justifyContent={JustifyContent.SPACE_BETWEEN}
      gap={8}
      padding={[0, 16]}
      height={SECTION_HEADER_HEIGHT}
    >
      <Flex alignItems={AlignItems.CENTER} gap={8}>
        <Text as="h2" size={TextSize.BODY_MD} weight={TextWeight.MEDIUM}>
          {label}
        </Text>
        {count !== undefined && (
          <Chip label={formatCount(count)} variant={ChipVariant.TERTIARY} size={ChipSize.SMALL} />
        )}
      </Flex>
      {actions}
    </Flex>
    <Divider />
  </Flex>
);

export default SectionHeader;
