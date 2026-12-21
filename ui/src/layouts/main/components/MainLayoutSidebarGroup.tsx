import { type FC, useState } from "react";

import { css } from "@linaria/core";
import { CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react";

import Icon, { IconVariant } from "@galaxy-io/dls/icons/Icon";
import Flex, { AlignItems, FlexDirection } from "@galaxy-io/dls/layout/Flex";
import { NavItem } from "@galaxy-io/dls/navigation/SidebarNav";
import Square from "@galaxy-io/dls/shapes/Square";
import { t } from "@galaxy-io/dls/theme/tokens/t";

import RouterLink from "@/components/RouterLink";

import {
  ALCHEMY_NAV_GROUP_TO_COLOR_MAP,
  ALCHEMY_NAV_GROUP_TO_ICON_MAP,
  ALCHEMY_NAV_GROUP_TO_ITEMS_MAP,
  ALCHEMY_NAV_GROUP_TO_LABEL_MAP,
  ALCHEMY_NAV_GROUP_TO_MAIN_ITEM_MAP,
  ALCHEMY_NAV_ITEM_TO_LABEL_MAP,
  ALCHEMY_NAV_ITEM_TO_PATH_MAP,
} from "@/module/nav";
import { createAlchemyHref } from "@/module/paths";
import type { AlchemyNavGroup, AlchemyNavItem } from "@/module/types";

const MAIN_LAYOUT_SIDEBAR_CARET_SIZE = 12;

const MAIN_LAYOUT_SIDEBAR_CHILD_CSS = css`
  padding-left: ${t.space[32]};
`;

interface MainLayoutSidebarGroupProps {
  group: AlchemyNavGroup;
  activeItem: AlchemyNavItem | undefined;
  isLast: boolean;
  isCollapsed: boolean;
}

const MainLayoutSidebarGroup: FC<MainLayoutSidebarGroupProps> = ({
  group,
  activeItem,
  isLast,
  isCollapsed,
}) => {
  const [isOpen, setIsOpen] = useState(true);

  const items = ALCHEMY_NAV_GROUP_TO_ITEMS_MAP[group];
  const isGroupActive = activeItem !== undefined && items.includes(activeItem);

  if (isCollapsed) {
    return (
      <NavItem
        label={ALCHEMY_NAV_GROUP_TO_LABEL_MAP[group]}
        icon={ALCHEMY_NAV_GROUP_TO_ICON_MAP[group]}
        href={createAlchemyHref(
          ALCHEMY_NAV_ITEM_TO_PATH_MAP[ALCHEMY_NAV_GROUP_TO_MAIN_ITEM_MAP[group]],
        )}
        as={RouterLink}
        isActive={isGroupActive}
      />
    );
  }

  return (
    <Flex direction={FlexDirection.COLUMN} gap={4} padding={isOpen && !isLast ? [0, 0, 8] : 0}>
      <NavItem
        label={ALCHEMY_NAV_GROUP_TO_LABEL_MAP[group]}
        icon={ALCHEMY_NAV_GROUP_TO_ICON_MAP[group]}
        isActive={isGroupActive && !isOpen}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        trailing={
          <Flex alignItems={AlignItems.CENTER} gap={8}>
            <Square color={ALCHEMY_NAV_GROUP_TO_COLOR_MAP[group]} />
            <Icon
              component={isOpen ? CaretDownIcon : CaretRightIcon}
              size={MAIN_LAYOUT_SIDEBAR_CARET_SIZE}
              variant={IconVariant.SECONDARY}
            />
          </Flex>
        }
      />
      {isOpen &&
        items.map((item) => (
          <NavItem
            key={item}
            label={ALCHEMY_NAV_ITEM_TO_LABEL_MAP[item]}
            href={createAlchemyHref(ALCHEMY_NAV_ITEM_TO_PATH_MAP[item])}
            as={RouterLink}
            isActive={activeItem === item}
            className={MAIN_LAYOUT_SIDEBAR_CHILD_CSS}
          />
        ))}
    </Flex>
  );
};

export default MainLayoutSidebarGroup;
