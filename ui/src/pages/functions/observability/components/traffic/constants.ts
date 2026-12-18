import { ChartPalette } from "@galaxy-io/dls/charts/types";
import type { SelectOption } from "@galaxy-io/dls/inputs/SelectInput";
import type { RoleColor } from "@galaxy-io/dls/theme/tokens/types";

import { MetricGranularity } from "@/gen/metrics/v1/metrics_pb";

import { INVOCATIONS_DAY_MS } from "@/components/invocations/constants";

import { ObservabilityTrafficFill } from "@/pages/functions/observability/types";

const OBSERVABILITY_TRAFFIC_HOURS_PER_DAY = 24;

export const OBSERVABILITY_TRAFFIC_GRANULARITY = MetricGranularity.HOUR;
export const OBSERVABILITY_TRAFFIC_DURATION_MS = 7 * INVOCATIONS_DAY_MS;
export const OBSERVABILITY_TRAFFIC_LEGEND_HEIGHT = 16;
export const OBSERVABILITY_TRAFFIC_LEGEND_OPACITIES = [0.15, 0.4, 0.65, 0.9];

export const OBSERVABILITY_TRAFFIC_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const OBSERVABILITY_TRAFFIC_HOURS = Array.from(
  { length: OBSERVABILITY_TRAFFIC_HOURS_PER_DAY },
  (_, hour) => String(hour),
);

export const OBSERVABILITY_TRAFFIC_FILL_TO_LABEL_MAP: Record<ObservabilityTrafficFill, string> = {
  [ObservabilityTrafficFill.FAILURES]: "Failures",
  [ObservabilityTrafficFill.VOLUME]: "Invocations",
  [ObservabilityTrafficFill.COLD]: "Cold boots",
};

export const OBSERVABILITY_TRAFFIC_FILL_TO_NOUN_MAP: Record<ObservabilityTrafficFill, string> = {
  [ObservabilityTrafficFill.FAILURES]: "failures",
  [ObservabilityTrafficFill.VOLUME]: "invocations",
  [ObservabilityTrafficFill.COLD]: "cold boots",
};

export const OBSERVABILITY_TRAFFIC_FILL_TO_COLOR_MAP: Record<ObservabilityTrafficFill, RoleColor> =
  {
    [ObservabilityTrafficFill.FAILURES]: "error",
    [ObservabilityTrafficFill.VOLUME]: "teal",
    [ObservabilityTrafficFill.COLD]: "orange",
  };

export const OBSERVABILITY_TRAFFIC_FILL_TO_CHART_PALETTE_MAP: Record<
  ObservabilityTrafficFill,
  ChartPalette
> = {
  [ObservabilityTrafficFill.FAILURES]: ChartPalette.ERROR,
  [ObservabilityTrafficFill.VOLUME]: ChartPalette.TEAL,
  [ObservabilityTrafficFill.COLD]: ChartPalette.ORANGE,
};

export const OBSERVABILITY_TRAFFIC_FILL_OPTIONS: SelectOption<ObservabilityTrafficFill>[] = [
  ObservabilityTrafficFill.FAILURES,
  ObservabilityTrafficFill.COLD,
].map((fill) => ({ id: fill, label: OBSERVABILITY_TRAFFIC_FILL_TO_LABEL_MAP[fill] }));
