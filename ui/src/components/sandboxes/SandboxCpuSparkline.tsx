import type { FC } from "react";

import Sparkline, { SparklineSize } from "@galaxy-io/dls/charts/Sparkline";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";
import { EMPTY_VALUE } from "@galaxy-io/dls/utils/format";

import { Metric, MetricDimension, MetricGranularity } from "@/gen/metrics/v1/metrics_pb";
import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import { useInvocationsTimeframeSince } from "@/components/invocations/hooks/useInvocationsTimeframeSince";
import { InvocationsTimeframe } from "@/components/invocations/types";
import { getSandboxLabel, isSandboxActive } from "@/components/sandboxes/utils";

import {
  createHostMetricFilters,
  createMetricsTimeseriesInput,
  useQueryTimeseriesQuery,
} from "@/api/queries/metrics";

interface SandboxCpuSparklineProps {
  sandbox: Sandbox;
}

const SandboxCpuSparkline: FC<SandboxCpuSparklineProps> = ({ sandbox }) => {
  const sinceMs = useInvocationsTimeframeSince(InvocationsTimeframe.ONE_HOUR);
  const { data } = useQueryTimeseriesQuery({
    input: createMetricsTimeseriesInput({
      metrics: [Metric.SANDBOX_CPU_USAGE],
      groupBy: MetricDimension.SANDBOX_ID,
      filters: createHostMetricFilters(sandbox.host),
      sinceMs,
      granularity: MetricGranularity.MINUTE,
    }),
    options: { placeholderData: (previous) => previous },
  });
  const series = data?.series.find(({ key }) => key === sandbox.id);

  if (!isSandboxActive(sandbox) || !series) {
    return (
      <Text size={TextSize.BODY_MD} variant={TextVariant.TERTIARY}>
        {EMPTY_VALUE}
      </Text>
    );
  }

  return (
    <Sparkline
      data={series.points.map(({ values }) => values[0] ?? null)}
      color="fuchsia"
      size={SparklineSize.X_SMALL}
      valueDomain={{ min: 0 }}
      fillWidth
      ariaLabel={`${getSandboxLabel(sandbox)} CPU over the last hour`}
    />
  );
};

export default SandboxCpuSparkline;
