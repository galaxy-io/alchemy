import type { FC } from "react";

import { ChartLineIcon } from "@phosphor-icons/react";

import Divider from "@galaxy-io/dls/layout/Divider";
import EmptyLayout from "@galaxy-io/dls/layout/EmptyLayout";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import PendingLayout from "@galaxy-io/dls/layout/PendingLayout";
import ScrollArea from "@galaxy-io/dls/layout/ScrollArea";
import { formatBytes } from "@galaxy-io/dls/utils/format";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import { INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP } from "@/components/invocations/constants";
import { useInvocationsTimeframeSince } from "@/components/invocations/hooks/useInvocationsTimeframeSince";
import InvocationsTimeframeToggle from "@/components/invocations/InvocationsTimeframeToggle";
import { InvocationsTimeframe } from "@/components/invocations/types";

import SandboxPageMetricsChart from "@/pages/sandboxes/components/metrics/SandboxPageMetricsChart";
import {
  getSandboxMetricsLabelFormatter,
  mapTimeseriesToSandboxMetrics,
} from "@/pages/sandboxes/utils";

import { useAlchemySearchUpdate, useSandboxSearch } from "@/module/hooks";
import type { SandboxSearch } from "@/module/schemas";

import { createSandboxMetricsInput, useQueryTimeseriesQuery } from "@/api/queries/metrics";

import { formatRatio } from "@/utils/format";

const SANDBOX_METRICS_RATIO_DOMAIN = { min: 0, max: 1 };

const formatSandboxMetricsBytes = (bytes: number) =>
  formatBytes(Math.round(bytes), { binary: true });

const formatSandboxMetricsRatio = (ratio: number) => formatRatio(ratio, 0);

interface SandboxPageMetricsProps {
  sandbox: Sandbox;
}

const SandboxPageMetrics: FC<SandboxPageMetricsProps> = ({ sandbox }) => {
  const { timeframe = InvocationsTimeframe.ONE_HOUR } = useSandboxSearch();
  const updateSearch = useAlchemySearchUpdate<SandboxSearch>();
  const sinceMs = useInvocationsTimeframeSince(timeframe);
  const { granularity } = INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP[timeframe];
  const { data, error, isPending, isPlaceholderData } = useQueryTimeseriesQuery({
    input: createSandboxMetricsInput({ sandboxId: sandbox.id, sinceMs, granularity }),
    options: { placeholderData: (previous) => previous },
  });

  const handleTimeframeChange = (next: InvocationsTimeframe) => {
    void updateSearch(
      (prev) => ({
        ...prev,
        timeframe: next === InvocationsTimeframe.ONE_HOUR ? undefined : next,
      }),
      { replace: true },
    );
  };

  const samples = mapTimeseriesToSandboxMetrics(data?.series ?? []);
  const latest = samples[samples.length - 1];
  const labelFormatter = getSandboxMetricsLabelFormatter(granularity);

  return (
    <Flex direction={FlexDirection.COLUMN} grow={1} minHeight={0}>
      <Flex padding={[12, 16]}>
        <InvocationsTimeframeToggle value={timeframe} onChange={handleTimeframeChange} />
      </Flex>
      <Divider />
      {!latest ? (
        isPending ? (
          <PendingLayout />
        ) : (
          <EmptyLayout
            icon={ChartLineIcon}
            header={error ? "Metrics unavailable" : "No metrics in this range"}
            description={error ? error.rawMessage : "Usage is recorded while the sandbox runs"}
          />
        )
      ) : (
        <ScrollArea>
          <Flex direction={FlexDirection.COLUMN}>
            <SandboxPageMetricsChart
              label="CPU"
              value={formatSandboxMetricsRatio(latest.cpuUsage)}
              points={samples.map((sample) => ({ x: sample.bucket, y: sample.cpuUsage }))}
              valueDomain={SANDBOX_METRICS_RATIO_DOMAIN}
              valueFormatter={formatSandboxMetricsRatio}
              labelFormatter={labelFormatter}
              isLoading={isPlaceholderData}
            />
            <Divider />
            <SandboxPageMetricsChart
              label="Memory"
              value={formatSandboxMetricsBytes(latest.memoryUsed)}
              points={samples.map((sample) => ({ x: sample.bucket, y: sample.memoryUsed }))}
              valueDomain={{ min: 0, max: latest.memoryTotal }}
              valueFormatter={formatSandboxMetricsBytes}
              labelFormatter={labelFormatter}
              isLoading={isPlaceholderData}
            />
            <Divider />
            <SandboxPageMetricsChart
              label="Disk"
              value={formatSandboxMetricsBytes(latest.diskUsed)}
              points={samples.map((sample) => ({ x: sample.bucket, y: sample.diskUsed }))}
              valueDomain={{ min: 0, max: latest.diskTotal }}
              valueFormatter={formatSandboxMetricsBytes}
              labelFormatter={labelFormatter}
              isLoading={isPlaceholderData}
            />
          </Flex>
        </ScrollArea>
      )}
    </Flex>
  );
};

export default SandboxPageMetrics;
