import { HostPageTab } from "@/pages/hosts/components/header/types";

import { AlchemyPath } from "@/module/paths";

export const HOST_PAGE_TABS_INSET = 16;

export const HOST_PAGE_TABS: HostPageTab[] = [
  HostPageTab.OVERVIEW,
  HostPageTab.FUNCTIONS,
  HostPageTab.SANDBOXES,
  HostPageTab.EVENTS,
];

export const HOST_PAGE_TAB_TO_LABEL_MAP: Record<HostPageTab, string> = {
  [HostPageTab.OVERVIEW]: "Overview",
  [HostPageTab.FUNCTIONS]: "Functions",
  [HostPageTab.SANDBOXES]: "Sandboxes",
  [HostPageTab.EVENTS]: "Events",
};

export const HOST_PAGE_TAB_TO_PATH_MAP: Record<HostPageTab, AlchemyPath> = {
  [HostPageTab.OVERVIEW]: AlchemyPath.HOST,
  [HostPageTab.FUNCTIONS]: AlchemyPath.HOST_FUNCTIONS,
  [HostPageTab.SANDBOXES]: AlchemyPath.HOST_SANDBOXES,
  [HostPageTab.EVENTS]: AlchemyPath.HOST_EVENTS,
};
