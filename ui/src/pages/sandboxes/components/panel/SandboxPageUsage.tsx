import type { FC } from "react";

import { ChartLineIcon } from "@phosphor-icons/react";

import ChartGroupProvider from "@galaxy-io/dls/charts/ChartGroupProvider";
import { ChartPalette } from "@galaxy-io/dls/charts/types";
import { useNow } from "@galaxy-io/dls/hooks/useNow";
import { ToggleInputSize } from "@galaxy-io/dls/inputs/ToggleInput";
import EmptyLayout, { EmptyLayoutSize } from "@galaxy-io/dls/layout/EmptyLayout";
import Flex, { AlignItems, FlexDirection, JustifyContent } from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextWeight } from "@galaxy-io/dls/text/Text";
import { EMPTY_VALUE, formatBytes } from "@galaxy-io/dls/utils/format";

import { type Sandbox, SandboxStatus } from "@/gen/sandboxes/v1/sandboxes_pb";

import { INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP } from "@/components/invocations/constants";
import { useInvocationsTimeframeSince } from "@/components/invocations/hooks/useInvocationsTimeframeSince";
import InvocationsTimeframeToggle from "@/components/invocations/InvocationsTimeframeToggle";
import { InvocationsTimeframe } from "@/components/invocations/types";

import SandboxPageUsageMetric from "@/pages/sandboxes/components/panel/SandboxPageUsageMetric";
import { SANDBOX_MIB_BYTES, SANDBOX_USAGE_FIRST_SAMPLE_WINDOW } from "@/pages/sandboxes/constants";
import {
  getSandboxMetricsLabelFormatter,
  mapTimeseriesToSandboxMetrics,
} from "@/pages/sandboxes/utils";

import { useAlchemySearchUpdate, useSandboxSearch } from "@/module/hooks";
import type { SandboxSearch } from "@/module/schemas";

import { METRICS_REFETCH_INTERVAL } from "@/api/queries/constants";
import { createSandboxMetricsInput, useQueryTimeseriesQuery } from "@/api/queries/metrics";
import { useSandboxPendingActions } from "@/api/queries/sandboxes";

import { getErrorMessage } from "@/utils/errors";
import { formatCount, formatRatio } from "@/utils/format";

const SANDBOX_USAGE_RATIO_DOMAIN = { min: 0, max: 1 };

const formatSandboxUsageBytes = (bytes: number) => formatBytes(Math.round(bytes), { binary: true });

const formatSandboxUsageRatio = (ratio: number) => formatRatio(ratio, 0);

interface SandboxPageUsageProps {
  sandbox: Sandbox;
}

const SandboxPageUsage: FC<SandboxPageUsageProps> = ({ sandbox }) => {
  const { timeframe = InvocationsTimeframe.ONE_HOUR } = useSandboxSearch();
  const updateSearch = useAlchemySearchUpdate<SandboxSearch>();
  const isRunning = sandbox.status === SandboxStatus.RUNNING;
  const sinceMs = useInvocationsTimeframeSince(timeframe);
  const { granularity } = INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP[timeframe];
  const { isStarting } = useSandboxPendingActions(sandbox.id);
  const now = useNow(METRICS_REFETCH_INTERVAL);
  const { data, error, isPending } = useQueryTimeseriesQuery({
    input: createSandboxMetricsInput({ sandboxId: sandbox.id, sinceMs, granularity }),
    options: {
      enabled: isRunning,
      placeholderData: (previous) => previous,
      refetchInterval: METRICS_REFETCH_INTERVAL,
    },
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

  const samples = isRunning ? mapTimeseriesToSandboxMetrics(data?.series ?? []) : [];
  const latest = samples[samples.length - 1];
  const memoryTotal =
    latest?.memoryTotal ?? (sandbox.resources?.memoryMib ?? 0) * SANDBOX_MIB_BYTES;
  const diskTotal = latest?.diskTotal ?? sandbox.diskMib * SANDBOX_MIB_BYTES;
  const startedAtMs = Number(sandbox.startedAt);
  const hasSampleSinceStart =
    latest !== undefined && Number(latest.bucket) + SANDBOX_USAGE_FIRST_SAMPLE_WINDOW > startedAtMs;
  const isAwaitingFirstSample =
    isRunning && !hasSampleSinceStart && now - startedAtMs < SANDBOX_USAGE_FIRST_SAMPLE_WINDOW;
  const isLoading =
    isStarting ||
    sandbox.status === SandboxStatus.STARTING ||
    isAwaitingFirstSample ||
    (isRunning && isPending);
  const labelFormatter = getSandboxMetricsLabelFormatter(granularity);

  const renderContent = () => {
    if (isRunning && !latest && error) {
      return (
        <EmptyLayout
          size={EmptyLayoutSize.SMALL}
          icon={ChartLineIcon}
          header="Usage unavailable"
          description={getErrorMessage(error, "Failed to load usage")}
        />
      );
    }

    return (
      <ChartGroupProvider>
        <Flex direction={FlexDirection.COLUMN} grow={1} gap={12} padding={[0, 16, 16]}>
          <SandboxPageUsageMetric
            label="CPU"
            color={ChartPalette.PURPLE}
            value={latest ? formatSandboxUsageRatio(latest.cpuUsage) : EMPTY_VALUE}
            limit={`${formatCount(sandbox.resources?.vcpus)} vCPU`}
            points={samples.map((sample) => ({ x: sample.bucket, y: sample.cpuUsage }))}
            valueDomain={SANDBOX_USAGE_RATIO_DOMAIN}
            valueFormatter={formatSandboxUsageRatio}
            labelFormatter={labelFormatter}
            hasCategoryAxis={false}
            isLoading={isLoading}
          />
          <SandboxPageUsageMetric
            label="Memory"
            color={ChartPalette.TEAL}
            value={latest ? formatSandboxUsageBytes(latest.memoryUsed) : EMPTY_VALUE}
            limit={formatSandboxUsageBytes(memoryTotal)}
            points={samples.map((sample) => ({ x: sample.bucket, y: sample.memoryUsed }))}
            valueDomain={{ min: 0, max: memoryTotal }}
            valueFormatter={formatSandboxUsageBytes}
            labelFormatter={labelFormatter}
            hasCategoryAxis={false}
            isLoading={isLoading}
          />
          <SandboxPageUsageMetric
            label="Disk"
            color={ChartPalette.ORANGE}
            value={latest ? formatSandboxUsageBytes(latest.diskUsed) : EMPTY_VALUE}
            limit={formatSandboxUsageBytes(diskTotal)}
            points={samples.map((sample) => ({ x: sample.bucket, y: sample.diskUsed }))}
            valueDomain={{ min: 0, max: diskTotal }}
            valueFormatter={formatSandboxUsageBytes}
            labelFormatter={labelFormatter}
            hasCategoryAxis={false}
            isLoading={isLoading}
          />
        </Flex>
      </ChartGroupProvider>
    );
  };

  return (
    <Flex direction={FlexDirection.COLUMN} grow={1}>
      <Flex
        alignItems={AlignItems.CENTER}
        justifyContent={JustifyContent.SPACE_BETWEEN}
        gap={16}
        padding={16}
      >
        <Text as="h2" size={TextSize.BODY_MD} weight={TextWeight.MEDIUM}>
          Usage
        </Text>
        <InvocationsTimeframeToggle
          value={timeframe}
          onChange={handleTimeframeChange}
          size={ToggleInputSize.SMALL}
        />
      </Flex>
      {renderContent()}
    </Flex>
  );
};

export default SandboxPageUsage;
