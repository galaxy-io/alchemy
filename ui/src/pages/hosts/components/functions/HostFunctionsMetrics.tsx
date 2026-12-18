import type { FC } from "react";

import BigNumber from "@galaxy-io/dls/charts/BigNumber";
import BigNumberGroup, { BigNumberGroupVariant } from "@galaxy-io/dls/charts/BigNumberGroup";
import Square from "@galaxy-io/dls/shapes/Square";

import { type Host, InstanceStatus } from "@/gen/functions/v1/host_pb";

import { HOSTS_INSTANCE_STATUS_TO_TONE_MAP } from "@/pages/hosts/constants";
import type { HostsInstanceRow } from "@/pages/hosts/types";

import { formatBinaryBytes, formatCount, formatMemory } from "@/utils/format";
import { sumBy } from "@/utils/sum";

interface HostFunctionsMetricsProps {
  host: Host;
  rows: HostsInstanceRow[];
}

const HostFunctionsMetrics: FC<HostFunctionsMetricsProps> = ({ host, rows }) => {
  const countStatus = (status: InstanceStatus) =>
    rows.filter(({ instance }) => instance.status === status).length;

  return (
    <BigNumberGroup
      ariaLabel="Function metrics"
      variant={BigNumberGroupVariant.PRIMARY}
      hasBorder
      fillWidth
      primary={<BigNumber label="Instances" value={formatCount(rows.length)} />}
    >
      <BigNumber
        label="Running"
        value={formatCount(countStatus(InstanceStatus.BUSY))}
        suffix={<Square {...HOSTS_INSTANCE_STATUS_TO_TONE_MAP[InstanceStatus.BUSY]} />}
      />
      <BigNumber
        label="Idle"
        value={formatCount(countStatus(InstanceStatus.READY))}
        suffix={<Square {...HOSTS_INSTANCE_STATUS_TO_TONE_MAP[InstanceStatus.READY]} />}
      />
      <BigNumber label="Invocations" value={formatCount(sumBy(rows, (row) => row.invocations))} />
      <BigNumber label="Warm memory" value={formatMemory(host.memoryMibIdle)} />
      <BigNumber label="Image cache" value={formatBinaryBytes(host.rootfsCacheBytes)} />
    </BigNumberGroup>
  );
};

export default HostFunctionsMetrics;
