import type { FC } from "react";

import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import Square from "@galaxy-io/dls/shapes/Square";
import Text, { TextSize, TextVariant, TextWeight } from "@galaxy-io/dls/text/Text";

import {
  ALCHEMY_NAV_GROUP_TO_COLOR_MAP,
  ALCHEMY_NAV_GROUP_TO_LABEL_MAP,
  ALCHEMY_NAV_ITEM_TO_LABEL_MAP,
} from "@/module/nav";
import type { AlchemyNavGroup, AlchemyNavItem } from "@/module/types";

interface NavHeadingProps {
  group: AlchemyNavGroup;
  item: AlchemyNavItem;
}

const NavHeading: FC<NavHeadingProps> = ({ group, item }) => (
  <Flex alignItems={AlignItems.CENTER} gap={8}>
    <Square color={ALCHEMY_NAV_GROUP_TO_COLOR_MAP[group]} />
    <Text as="h1" size={TextSize.HEADING_MD} weight={TextWeight.MEDIUM}>
      {ALCHEMY_NAV_GROUP_TO_LABEL_MAP[group]}
    </Text>
    <Text size={TextSize.HEADING_MD} variant={TextVariant.TERTIARY} aria-hidden>
      /
    </Text>
    <Text size={TextSize.HEADING_MD} weight={TextWeight.REGULAR}>
      {ALCHEMY_NAV_ITEM_TO_LABEL_MAP[item]}
    </Text>
  </Flex>
);

export default NavHeading;
