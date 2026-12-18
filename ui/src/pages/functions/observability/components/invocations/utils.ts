import { match } from "ts-pattern";

import type { BarChartGroupDatum } from "@galaxy-io/dls/charts/BarChart";
import type { ChartSelection } from "@galaxy-io/dls/charts/types";

import type { Function as AlchemyFunction } from "@/gen/functions/v1/functions_pb";
import { InvocationStatus } from "@/gen/functions/v1/invocations_pb";
import type { Timeseries } from "@/gen/metrics/v1/metrics_pb";

import {
  INVOCATION_STATUS_TO_CHART_PALETTE_MAP,
  INVOCATION_STATUS_TO_LABEL_MAP,
  INVOCATION_STATUS_TO_WIRE_TOKEN_MAP,
} from "@/components/invocations/constants";
import { mapWireTokenToInvocationStatus } from "@/components/invocations/utils";
import { MetricGroup } from "@/components/metrics/types";

import {
  OBSERVABILITY_INVOCATIONS_COLOR,
  OBSERVABILITY_INVOCATIONS_FUNCTION_COLORS,
  OBSERVABILITY_INVOCATIONS_LABEL,
} from "@/pages/functions/observability/components/invocations/constants";
import type {
  ObservabilityInvocationsMetric,
  ObservabilityInvocationsSeriesEntry,
} from "@/pages/functions/observability/components/invocations/types";

import { formatCount } from "@/utils/format";

const sumTimeseries = ({ points }: Pick<Timeseries, "points">) =>
  points.reduce((total, point) => total + (point.values[0] ?? 0), 0);

const getObservabilityInvocationsStatusEntries = (
  series: Timeseries[],
): ObservabilityInvocationsSeriesEntry[] =>
  series.map(({ key, points }) => {
    const status = mapWireTokenToInvocationStatus(key);
    return {
      key,
      label: `${formatCount(sumTimeseries({ points }))} ${INVOCATION_STATUS_TO_LABEL_MAP[status].toLowerCase()}`,
      color: INVOCATION_STATUS_TO_CHART_PALETTE_MAP[status],
      points,
    };
  });

const getObservabilityInvocationsFunctionEntries = (
  series: Timeseries[],
  functionsById: Map<AlchemyFunction["id"], AlchemyFunction>,
): ObservabilityInvocationsSeriesEntry[] =>
  series
    .map((functionSeries) => ({ functionSeries, total: sumTimeseries(functionSeries) }))
    .filter(({ total }) => total > 0)
    .sort((a, b) => b.total - a.total)
    .map(({ functionSeries: { key, points } }, index) => ({
      key,
      label: functionsById.get(key)?.name ?? key,
      color:
        OBSERVABILITY_INVOCATIONS_FUNCTION_COLORS[
          index % OBSERVABILITY_INVOCATIONS_FUNCTION_COLORS.length
        ],
      points,
    }));

const getObservabilityInvocationsEntries = (
  group: MetricGroup,
  series: Timeseries[],
  functionsById: Map<AlchemyFunction["id"], AlchemyFunction>,
): ObservabilityInvocationsSeriesEntry[] =>
  match(group)
    .with(MetricGroup.STATUS, () => getObservabilityInvocationsStatusEntries(series))
    .with(MetricGroup.FUNCTION, () =>
      getObservabilityInvocationsFunctionEntries(series, functionsById),
    )
    .otherwise(() => [
      {
        key: OBSERVABILITY_INVOCATIONS_LABEL,
        label: OBSERVABILITY_INVOCATIONS_LABEL,
        color: OBSERVABILITY_INVOCATIONS_COLOR,
        points: series[0]?.points ?? [],
      },
    ]);

export const mapTimeseriesToInvocationsGroups = (
  group: MetricGroup,
  series: Timeseries[],
  functionsById: Map<AlchemyFunction["id"], AlchemyFunction>,
): BarChartGroupDatum<ObservabilityInvocationsMetric>[] => {
  const hasInvocations = series.some((keySeries) => sumTimeseries(keySeries) > 0);
  if (!hasInvocations) return [];
  const entries = getObservabilityInvocationsEntries(group, series, functionsById);
  return (series[0]?.points ?? []).map((point, bucketIndex) => ({
    label: point.bucketStartMs.toString(),
    bars: [
      {
        metric: "invocations",
        components: entries.map(({ key, label, color, points }) => ({
          key,
          label,
          value: points[bucketIndex]?.values[0] ?? 0,
          color,
        })),
      },
    ],
  }));
};

export const getObservabilityInvocationsFunctionIds = (group: MetricGroup, series: Timeseries[]) =>
  match(group)
    .with(MetricGroup.FUNCTION, () =>
      series
        .filter((functionSeries) => functionSeries.key !== "" && sumTimeseries(functionSeries) > 0)
        .map(({ key }) => key),
    )
    .otherwise(() => []);

export const getObservabilityInvocationsSeriesKey = (
  group: MetricGroup,
  invocationsStatus: InvocationStatus | undefined,
  invocationsFunction: AlchemyFunction["id"] | undefined,
) =>
  match(group)
    .with(MetricGroup.STATUS, () =>
      invocationsStatus === undefined
        ? undefined
        : INVOCATION_STATUS_TO_WIRE_TOKEN_MAP[invocationsStatus],
    )
    .with(MetricGroup.FUNCTION, () => invocationsFunction)
    .otherwise(() => undefined);

const mapSeriesKeyToInvocationsStatus = (seriesKey: string | undefined) => {
  const status = mapWireTokenToInvocationStatus(seriesKey ?? "");
  return status === InvocationStatus.UNSPECIFIED ? undefined : status;
};

export const mapChartSelectionToInvocationsFilter = (
  group: MetricGroup,
  selection: ChartSelection | undefined,
) => ({
  invocationsBucket:
    selection?.categoryKey === undefined ? undefined : BigInt(selection.categoryKey),
  ...match(group)
    .with(MetricGroup.STATUS, () => ({
      invocationsStatus: mapSeriesKeyToInvocationsStatus(selection?.seriesKey),
      invocationsFunction: undefined,
    }))
    .with(MetricGroup.FUNCTION, () => ({
      invocationsStatus: undefined,
      invocationsFunction: selection?.seriesKey || undefined,
    }))
    .otherwise(() => ({ invocationsStatus: undefined, invocationsFunction: undefined })),
});
