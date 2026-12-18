import { ChartPalette, type ChartSeriesStyles } from "@galaxy-io/dls/charts/types";

import { MetricGroup } from "@/components/metrics/types";

import type { ObservabilityInvocationsMetric } from "@/pages/functions/observability/components/invocations/types";

export const OBSERVABILITY_INVOCATIONS_LABEL = "Invocations";
export const OBSERVABILITY_INVOCATIONS_COLOR = ChartPalette.PURPLE;

export const OBSERVABILITY_INVOCATIONS_SERIES: ChartSeriesStyles<ObservabilityInvocationsMetric> = {
  invocations: { label: OBSERVABILITY_INVOCATIONS_LABEL },
};

export const OBSERVABILITY_INVOCATIONS_GROUP_TO_ARIA_LABEL_MAP: Partial<
  Record<MetricGroup, string>
> = {
  [MetricGroup.NONE]: OBSERVABILITY_INVOCATIONS_LABEL,
  [MetricGroup.STATUS]: "Invocations by status",
  [MetricGroup.FUNCTION]: "Invocations by function",
};

export const OBSERVABILITY_INVOCATIONS_FUNCTION_COLORS: ChartPalette[] = [
  ChartPalette.PURPLE,
  ChartPalette.PINK,
  ChartPalette.BLUE,
  ChartPalette.TEAL,
  ChartPalette.LIME,
  ChartPalette.ORANGE,
  ChartPalette.YELLOW,
  ChartPalette.GREEN,
];
