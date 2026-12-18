import type { RoleColor } from "@galaxy-io/dls/theme/tokens/types";

import { MetricDimension } from "@/gen/metrics/v1/metrics_pb";

import { MetricGroup } from "@/components/metrics/types";

export const METRIC_CARD_HEADER_HEIGHT = 24;
export const METRIC_GROUP_SELECT_WIDTH = 110;

export const METRIC_GROUP_TO_LABEL_MAP: Record<MetricGroup, string> = {
  [MetricGroup.NONE]: "None",
  [MetricGroup.HOST]: "Host",
  [MetricGroup.TYPE]: "Type",
  [MetricGroup.STATUS]: "Status",
  [MetricGroup.FUNCTION]: "Function",
  [MetricGroup.START_KIND]: "Start kind",
};

export const METRIC_GROUP_TO_DIMENSION_MAP: Record<MetricGroup, MetricDimension> = {
  [MetricGroup.NONE]: MetricDimension.UNSPECIFIED,
  [MetricGroup.HOST]: MetricDimension.HOST,
  [MetricGroup.TYPE]: MetricDimension.UNSPECIFIED,
  [MetricGroup.STATUS]: MetricDimension.STATUS,
  [MetricGroup.FUNCTION]: MetricDimension.FUNCTION_ID,
  [MetricGroup.START_KIND]: MetricDimension.START_KIND,
};

export const METRIC_SERIES_COLORS: RoleColor[] = [
  "indigo",
  "emerald",
  "amber",
  "rose",
  "cyan",
  "lime",
  "violet",
  "orange",
  "teal",
  "pink",
];

export const METRIC_CARD_COLUMNS = "repeat(auto-fit, minmax(min(280px, 100%), 1fr))";
