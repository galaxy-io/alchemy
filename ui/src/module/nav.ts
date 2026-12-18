import {
  ChartLineIcon,
  CpuIcon,
  CubeIcon,
  type Icon,
  ListMagnifyingGlassIcon,
  TerminalWindowIcon,
} from "@phosphor-icons/react";

import type { PaletteColor } from "@galaxy-io/dls/theme/tokens/types";

import { AlchemyPath } from "@/module/paths";
import { AlchemyNavGroup, AlchemyNavItem } from "@/module/types";

export const ALCHEMY_NAV_ITEMS: AlchemyNavItem[] = [AlchemyNavItem.HOSTS];

export const ALCHEMY_NAV_GROUPS: AlchemyNavGroup[] = [
  AlchemyNavGroup.FUNCTIONS,
  AlchemyNavGroup.SANDBOXES,
];

export const ALCHEMY_NAV_GROUP_TO_LABEL_MAP: Record<AlchemyNavGroup, string> = {
  [AlchemyNavGroup.FUNCTIONS]: "Functions",
  [AlchemyNavGroup.SANDBOXES]: "Sandboxes",
};

export const ALCHEMY_NAV_GROUPS_LABEL = "Workloads";

export const ALCHEMY_NAV_GROUP_TO_ICON_MAP: Record<AlchemyNavGroup, Icon> = {
  [AlchemyNavGroup.FUNCTIONS]: CubeIcon,
  [AlchemyNavGroup.SANDBOXES]: TerminalWindowIcon,
};

export const ALCHEMY_NAV_GROUP_TO_COLOR_MAP: Record<AlchemyNavGroup, PaletteColor> = {
  [AlchemyNavGroup.FUNCTIONS]: "sky",
  [AlchemyNavGroup.SANDBOXES]: "fuchsia",
};

export const ALCHEMY_NAV_GROUP_TO_ITEMS_MAP: Record<AlchemyNavGroup, AlchemyNavItem[]> = {
  [AlchemyNavGroup.FUNCTIONS]: [
    AlchemyNavItem.FUNCTIONS_OVERVIEW,
    AlchemyNavItem.FUNCTIONS,
    AlchemyNavItem.FUNCTIONS_EVENTS,
  ],
  [AlchemyNavGroup.SANDBOXES]: [AlchemyNavItem.SANDBOXES_OVERVIEW, AlchemyNavItem.SANDBOXES],
};

export const ALCHEMY_NAV_GROUP_TO_MAIN_ITEM_MAP: Record<AlchemyNavGroup, AlchemyNavItem> = {
  [AlchemyNavGroup.FUNCTIONS]: AlchemyNavItem.FUNCTIONS,
  [AlchemyNavGroup.SANDBOXES]: AlchemyNavItem.SANDBOXES,
};

export const ALCHEMY_NAV_ALL_ITEMS: AlchemyNavItem[] = [
  ...ALCHEMY_NAV_ITEMS,
  ...ALCHEMY_NAV_GROUPS.flatMap((group) => ALCHEMY_NAV_GROUP_TO_ITEMS_MAP[group]),
];

export const ALCHEMY_NAV_ITEM_TO_LABEL_MAP: Record<AlchemyNavItem, string> = {
  [AlchemyNavItem.HOSTS]: "Hosts",
  [AlchemyNavItem.FUNCTIONS_OVERVIEW]: "Overview",
  [AlchemyNavItem.FUNCTIONS]: "Functions",
  [AlchemyNavItem.FUNCTIONS_EVENTS]: "Events",
  [AlchemyNavItem.SANDBOXES_OVERVIEW]: "Overview",
  [AlchemyNavItem.SANDBOXES]: "Sandboxes",
};

export const ALCHEMY_NAV_ITEM_TO_COMMAND_LABEL_MAP: Record<AlchemyNavItem, string> = {
  [AlchemyNavItem.HOSTS]: "Hosts",
  [AlchemyNavItem.FUNCTIONS_OVERVIEW]: "Functions overview",
  [AlchemyNavItem.FUNCTIONS]: "Functions",
  [AlchemyNavItem.FUNCTIONS_EVENTS]: "Functions events",
  [AlchemyNavItem.SANDBOXES_OVERVIEW]: "Sandboxes overview",
  [AlchemyNavItem.SANDBOXES]: "Sandboxes",
};

export const ALCHEMY_NAV_ITEM_TO_ICON_MAP: Record<AlchemyNavItem, Icon> = {
  [AlchemyNavItem.HOSTS]: CpuIcon,
  [AlchemyNavItem.FUNCTIONS_OVERVIEW]: ChartLineIcon,
  [AlchemyNavItem.FUNCTIONS]: CubeIcon,
  [AlchemyNavItem.FUNCTIONS_EVENTS]: ListMagnifyingGlassIcon,
  [AlchemyNavItem.SANDBOXES_OVERVIEW]: ChartLineIcon,
  [AlchemyNavItem.SANDBOXES]: TerminalWindowIcon,
};

export const ALCHEMY_NAV_ITEM_TO_PATH_MAP: Record<AlchemyNavItem, AlchemyPath> = {
  [AlchemyNavItem.HOSTS]: AlchemyPath.HOSTS,
  [AlchemyNavItem.FUNCTIONS_OVERVIEW]: AlchemyPath.FUNCTIONS_OVERVIEW,
  [AlchemyNavItem.FUNCTIONS]: AlchemyPath.FUNCTIONS,
  [AlchemyNavItem.FUNCTIONS_EVENTS]: AlchemyPath.FUNCTIONS_EVENTS,
  [AlchemyNavItem.SANDBOXES_OVERVIEW]: AlchemyPath.SANDBOXES_OVERVIEW,
  [AlchemyNavItem.SANDBOXES]: AlchemyPath.SANDBOXES,
};

export const ALCHEMY_NAV_ITEMS_BY_SPECIFICITY: AlchemyNavItem[] = [...ALCHEMY_NAV_ALL_ITEMS].sort(
  (a, b) => ALCHEMY_NAV_ITEM_TO_PATH_MAP[b].length - ALCHEMY_NAV_ITEM_TO_PATH_MAP[a].length,
);

export const ALCHEMY_NAV_ITEM_TO_KEYWORDS_MAP: Record<AlchemyNavItem, string[]> = {
  [AlchemyNavItem.HOSTS]: ["instances", "firecracker", "capacity"],
  [AlchemyNavItem.FUNCTIONS_OVERVIEW]: ["observability", "dashboard", "metrics"],
  [AlchemyNavItem.FUNCTIONS]: ["images", "lambda"],
  [AlchemyNavItem.FUNCTIONS_EVENTS]: ["invocations", "runs", "calls", "logs", "audit"],
  [AlchemyNavItem.SANDBOXES_OVERVIEW]: ["dashboard", "metrics", "usage"],
  [AlchemyNavItem.SANDBOXES]: ["shell", "microvm", "exec"],
};

export const ALCHEMY_NAV_ITEM_TO_COMMAND_ID_MAP: Record<AlchemyNavItem, string> = {
  [AlchemyNavItem.HOSTS]: "go-hosts",
  [AlchemyNavItem.FUNCTIONS_OVERVIEW]: "go-functions-overview",
  [AlchemyNavItem.FUNCTIONS]: "go-functions",
  [AlchemyNavItem.FUNCTIONS_EVENTS]: "go-functions-events",
  [AlchemyNavItem.SANDBOXES_OVERVIEW]: "go-sandboxes-overview",
  [AlchemyNavItem.SANDBOXES]: "go-sandboxes",
};
