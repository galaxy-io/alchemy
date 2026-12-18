import type { FC } from "react";

import ChartGroupProvider from "@galaxy-io/dls/charts/ChartGroupProvider";
import { ChartCurve } from "@galaxy-io/dls/charts/types";
import Grid from "@galaxy-io/dls/layout/Grid";

import { Metric } from "@/gen/metrics/v1/metrics_pb";

import { METRIC_CARD_COLUMNS } from "@/components/metrics/constants";
import {
  SANDBOXES_DEFAULT_METRIC_GROUP,
  SANDBOXES_DEFAULT_VCPU_GROUP,
} from "@/components/sandboxes/constants";

import {
  SANDBOXES_OVERVIEW_ALL_LABEL,
  SANDBOXES_OVERVIEW_RUNNING_LABEL,
} from "@/pages/sandboxes/components/overview/constants";
import SandboxesOverviewWidget from "@/pages/sandboxes/components/overview/SandboxesOverviewWidget";
import { useSandboxesTotals } from "@/pages/sandboxes/hooks/useSandboxesTotals";

import { formatCount, formatMemory } from "@/utils/format";

const SandboxesOverviewMetrics: FC = () => {
  const totals = useSandboxesTotals();

  return (
    <ChartGroupProvider>
      <Grid columns={METRIC_CARD_COLUMNS} gap={12} padding={16}>
        <SandboxesOverviewWidget
          label="Running"
          value={formatCount(totals.running)}
          caption={`of ${formatCount(totals.sandboxes)} sandboxes`}
          metric={Metric.SANDBOX_COUNT}
          groupParam="runningGroup"
          defaultGroup={SANDBOXES_DEFAULT_METRIC_GROUP}
          seriesLabel={SANDBOXES_OVERVIEW_RUNNING_LABEL}
          seriesColor="fuchsia"
          max={totals.sandboxes}
          curve={ChartCurve.STEP}
          hostnames={totals.hostnames}
          valueFormatter={formatCount}
        />
        <SandboxesOverviewWidget
          label="vCPU"
          value={formatCount(totals.vcpus)}
          caption={`of ${formatCount(totals.hostVcpus)} reserved`}
          metric={Metric.SANDBOX_VCPUS}
          groupParam="vcpuGroup"
          defaultGroup={SANDBOXES_DEFAULT_VCPU_GROUP}
          seriesLabel={SANDBOXES_OVERVIEW_ALL_LABEL}
          hostnames={totals.hostnames}
          valueFormatter={formatCount}
        />
        <SandboxesOverviewWidget
          label="Memory"
          value={formatMemory(totals.memoryMib)}
          caption={`of ${formatMemory(totals.hostMemoryMib)} reserved`}
          metric={Metric.SANDBOX_MEMORY_MIB}
          groupParam="memoryGroup"
          defaultGroup={SANDBOXES_DEFAULT_METRIC_GROUP}
          seriesLabel={SANDBOXES_OVERVIEW_ALL_LABEL}
          hostnames={totals.hostnames}
          valueFormatter={formatMemory}
        />
        <SandboxesOverviewWidget
          label="Disk"
          value={formatMemory(totals.diskMib)}
          caption="allocated"
          metric={Metric.SANDBOX_DISK_MIB}
          groupParam="diskGroup"
          defaultGroup={SANDBOXES_DEFAULT_METRIC_GROUP}
          seriesLabel={SANDBOXES_OVERVIEW_ALL_LABEL}
          hostnames={totals.hostnames}
          valueFormatter={formatMemory}
        />
      </Grid>
    </ChartGroupProvider>
  );
};

export default SandboxesOverviewMetrics;
