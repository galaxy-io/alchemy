import type { FC } from "react";

import { CpuIcon, HardDrivesIcon, MemoryIcon } from "@phosphor-icons/react";

import Chip from "@galaxy-io/dls/chips/Chip";
import Divider from "@galaxy-io/dls/layout/Divider";
import Flex, { FlexDirection, FlexWrap } from "@galaxy-io/dls/layout/Flex";
import ScrollArea from "@galaxy-io/dls/layout/ScrollArea";
import DescriptionList, { DescriptionListSize } from "@galaxy-io/dls/lists/DescriptionList";
import { FontFamily } from "@galaxy-io/dls/theme/enums";
import Tooltip from "@galaxy-io/dls/tooltip/Tooltip";
import { formatDuration } from "@galaxy-io/dls/utils/format";

import { type Sandbox, SandboxStatus } from "@/gen/sandboxes/v1/sandboxes_pb";

import RelativeTime from "@/components/RelativeTime";

import SandboxPageDetailsSection from "@/pages/sandboxes/components/details/SandboxPageDetailsSection";
import SandboxPageDetailsValue from "@/pages/sandboxes/components/details/SandboxPageDetailsValue";
import SandboxStatusChip from "@/pages/sandboxes/components/SandboxStatusChip";
import { SANDBOX_NETWORK_TO_LABEL_MAP } from "@/pages/sandboxes/constants";
import { formatSandboxImage } from "@/pages/sandboxes/utils";

import { formatCount, formatMemory } from "@/utils/format";

interface SandboxPageOverviewProps {
  sandbox: Sandbox;
}

const SandboxPageOverview: FC<SandboxPageOverviewProps> = ({ sandbox }) => {
  const isRunning = sandbox.status === SandboxStatus.RUNNING;
  const env = Object.entries(sandbox.env).sort(([a], [b]) => a.localeCompare(b));

  return (
    <ScrollArea>
      <Flex direction={FlexDirection.COLUMN}>
        <SandboxPageDetailsSection label="Details">
          <DescriptionList
            size={DescriptionListSize.SMALL}
            isValueTrailing
            items={[
              {
                label: "ID",
                value: <SandboxPageDetailsValue value={sandbox.id} />,
                isCopyable: true,
                copyValue: sandbox.id,
              },
              { label: "Status", value: <SandboxStatusChip sandbox={sandbox} /> },
              {
                label: "Image",
                value: (
                  <Tooltip body={sandbox.image}>
                    <SandboxPageDetailsValue value={formatSandboxImage(sandbox.image)} />
                  </Tooltip>
                ),
                isCopyable: true,
                copyValue: sandbox.image,
              },
              { label: "Outbound", value: SANDBOX_NETWORK_TO_LABEL_MAP[sandbox.network] },
              { label: "Host", value: sandbox.host, family: FontFamily.MONO },
            ]}
          />
        </SandboxPageDetailsSection>
        <Divider />
        <SandboxPageDetailsSection label="Resources">
          <Flex gap={8} wrap={FlexWrap.WRAP}>
            <Chip icon={CpuIcon} label={`${formatCount(sandbox.resources?.vcpus)} vCPU`} />
            <Chip icon={MemoryIcon} label={formatMemory(sandbox.resources?.memoryMib ?? 0)} />
            <Chip icon={HardDrivesIcon} label={formatMemory(sandbox.diskMib)} />
          </Flex>
        </SandboxPageDetailsSection>
        <Divider />
        <SandboxPageDetailsSection label="Lifecycle">
          <DescriptionList
            size={DescriptionListSize.SMALL}
            isValueTrailing
            items={[
              { label: "Created", value: <RelativeTime unixMillis={sandbox.createdAt} /> },
              {
                label: isRunning ? "Started" : "Last started",
                value: <RelativeTime unixMillis={sandbox.startedAt} />,
              },
              isRunning
                ? {
                    label: "Uptime",
                    value: formatDuration(Date.now() - Number(sandbox.startedAt)),
                  }
                : { label: "Stopped", value: <RelativeTime unixMillis={sandbox.stoppedAt} /> },
            ]}
          />
        </SandboxPageDetailsSection>
        {env.length > 0 && (
          <>
            <Divider />
            <SandboxPageDetailsSection label="Environment">
              <DescriptionList
                size={DescriptionListSize.SMALL}
                isValueTrailing
                items={env.map(([label, value]) => ({
                  label,
                  value: <SandboxPageDetailsValue value={value} />,
                }))}
              />
            </SandboxPageDetailsSection>
          </>
        )}
      </Flex>
    </ScrollArea>
  );
};

export default SandboxPageOverview;
