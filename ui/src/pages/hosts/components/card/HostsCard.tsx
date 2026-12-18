import type { FC } from "react";

import { CpuIcon } from "@phosphor-icons/react";

import Divider from "@galaxy-io/dls/layout/Divider";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import Grid from "@galaxy-io/dls/layout/Grid";
import Widget from "@galaxy-io/dls/widget/Widget";

import type { Host } from "@/gen/functions/v1/host_pb";

import HostsCardCacheSegment from "@/pages/hosts/components/card/HostsCardCacheSegment";
import HostsCardFooterStat from "@/pages/hosts/components/card/HostsCardFooterStat";
import HostsCardStripCell from "@/pages/hosts/components/card/HostsCardStripCell";
import HostsCardUsage from "@/pages/hosts/components/card/HostsCardUsage";
import HostsHealthLabel from "@/pages/hosts/components/HostsHealthLabel";
import HostsSlotMap from "@/pages/hosts/components/HostsSlotMap";
import {
  HOSTS_CARD_FOOTER_COLUMNS,
  HOSTS_UPTIME_STATE_TO_LABEL_MAP,
} from "@/pages/hosts/constants";
import type { HostsUptimeHour } from "@/pages/hosts/types";
import {
  formatHostsUptime,
  getHostsBusyMemory,
  getHostsBusyVcpus,
  getHostsImageName,
  isHostsImageUnused,
} from "@/pages/hosts/utils";

import { useAlchemyNavigate } from "@/module/hooks";
import { AlchemyPath } from "@/module/paths";

import { formatBinaryBytes, formatCount, formatMemoryUsage } from "@/utils/format";

interface HostsCardProps {
  host: Host;
  uptime: HostsUptimeHour[];
}

const HostsCard: FC<HostsCardProps> = ({ host, uptime }) => {
  const navigate = useAlchemyNavigate();

  return (
    <Widget
      header={host.hostname}
      icon={CpuIcon}
      isInteractive
      onClick={() => void navigate({ to: AlchemyPath.HOST, params: { id: host.hostname } })}
      actions={<HostsHealthLabel host={host} />}
      isFlush
      gap={0}
    >
      <Flex direction={FlexDirection.COLUMN} padding={12}>
        <HostsSlotMap host={host} />
      </Flex>
      <Divider />
      <Flex direction={FlexDirection.COLUMN} gap={12} padding={12}>
        <HostsCardUsage
          label="vCPU"
          used={getHostsBusyVcpus(host)}
          budget={Number(host.vcpus)}
          value={`${formatCount(getHostsBusyVcpus(host))} / ${formatCount(Number(host.vcpus))}`}
        />
        <HostsCardUsage
          label="Memory"
          used={getHostsBusyMemory(host)}
          budget={Number(host.memoryMib)}
          value={formatMemoryUsage(getHostsBusyMemory(host), Number(host.memoryMib))}
        />
      </Flex>
      <Divider />
      <Grid columns={HOSTS_CARD_FOOTER_COLUMNS} gap={16} padding={12}>
        <HostsCardFooterStat label="Uptime" value={formatHostsUptime(host, Date.now())}>
          <Flex gap={2}>
            {uptime.map(({ bucket, state }) => (
              <HostsCardStripCell
                key={bucket}
                data-state={state}
                title={HOSTS_UPTIME_STATE_TO_LABEL_MAP[state]}
              />
            ))}
          </Flex>
        </HostsCardFooterStat>
        <HostsCardFooterStat label="Rootfs cache" value={formatBinaryBytes(host.rootfsCacheBytes)}>
          <Flex gap={2}>
            {host.images.map((image) => (
              <HostsCardCacheSegment
                key={image.digest}
                data-kind={image.kind}
                data-unused={isHostsImageUnused(image)}
                style={{ "--gx-hosts-cache-segment-size": Number(image.sizeBytes) }}
                title={`${getHostsImageName(image)} ${formatBinaryBytes(image.sizeBytes)}`}
              />
            ))}
          </Flex>
        </HostsCardFooterStat>
      </Grid>
    </Widget>
  );
};

export default HostsCard;
