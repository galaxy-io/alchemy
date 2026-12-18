import type { FC } from "react";

import { styled } from "@linaria/react";

import Icon, { IconVariant } from "@galaxy-io/dls/icons/Icon";
import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextWeight } from "@galaxy-io/dls/text/Text";
import { t } from "@galaxy-io/dls/theme/tokens/t";

import {
  ALCHEMY_NAV_GROUP_TO_COLOR_MAP,
  ALCHEMY_NAV_GROUP_TO_ICON_MAP,
  ALCHEMY_NAV_ITEM_TO_LABEL_MAP,
} from "@/module/nav";
import type { AlchemyNavGroup, AlchemyNavItem } from "@/module/types";

const NAV_HEADING_ICON_SIZE = 20;

const NavHeadingIcon = styled.div<{ $color: string }>`
  display: flex;
  color: ${({ $color }) => $color};
`;

interface NavHeadingProps {
  group: AlchemyNavGroup;
  item: AlchemyNavItem;
}

const NavHeading: FC<NavHeadingProps> = ({ group, item }) => (
  <Flex alignItems={AlignItems.CENTER} gap={8}>
    <NavHeadingIcon $color={t.color.mark[ALCHEMY_NAV_GROUP_TO_COLOR_MAP[group]]}>
      <Icon
        component={ALCHEMY_NAV_GROUP_TO_ICON_MAP[group]}
        size={NAV_HEADING_ICON_SIZE}
        variant={IconVariant.INHERIT}
      />
    </NavHeadingIcon>
    <Text as="h1" size={TextSize.HEADING_MD} weight={TextWeight.MEDIUM}>
      {ALCHEMY_NAV_ITEM_TO_LABEL_MAP[item]}
    </Text>
  </Flex>
);

export default NavHeading;
