import type { FC } from "react";

import { CpuIcon, HardDrivesIcon, MemoryIcon } from "@phosphor-icons/react";

import Chip, { ChipSize } from "@galaxy-io/dls/chips/Chip";
import Flex from "@galaxy-io/dls/layout/Flex";
import Link from "@galaxy-io/dls/links/Link";
import DescriptionList, { DescriptionListSize } from "@galaxy-io/dls/lists/DescriptionList";
import Text, { TextSize } from "@galaxy-io/dls/text/Text";
import { FontFamily } from "@galaxy-io/dls/theme/enums";
import Tooltip from "@galaxy-io/dls/tooltip/Tooltip";
import { EMPTY_VALUE } from "@galaxy-io/dls/utils/format";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import MonoText from "@/components/MonoText";
import RouterLink from "@/components/RouterLink";
import { formatSandboxIdleStop, formatSandboxImage } from "@/components/sandboxes/utils";

import SandboxPagePanelSection from "@/pages/sandboxes/components/panel/SandboxPagePanelSection";
import SandboxPagePanelValue from "@/pages/sandboxes/components/panel/SandboxPagePanelValue";
import { SANDBOX_NETWORK_TO_LABEL_MAP } from "@/pages/sandboxes/constants";

import { AlchemyPath, createAlchemyHref } from "@/module/paths";

import { formatCount, formatMemory } from "@/utils/format";

interface SandboxPagePanelDetailsProps {
  sandbox: Sandbox;
}

const SandboxPagePanelDetails: FC<SandboxPagePanelDetailsProps> = ({ sandbox }) => (
  <SandboxPagePanelSection label="Details">
    <DescriptionList
      size={DescriptionListSize.SMALL}
      isValueTrailing
      hasDividers
      items={[
        {
          label: "ID",
          value: <SandboxPagePanelValue value={sandbox.id} />,
          isCopyable: true,
          copyValue: sandbox.id,
        },
        {
          label: "Image",
          value: (
            <Tooltip body={sandbox.image}>
              <Text size={TextSize.BODY_SM} family={FontFamily.MONO} lineClamp={1}>
                {formatSandboxImage(sandbox.image)}
              </Text>
            </Tooltip>
          ),
          isCopyable: true,
          copyValue: sandbox.image,
        },
        {
          label: "Host",
          value: sandbox.host ? (
            <Link href={createAlchemyHref(AlchemyPath.HOST, { id: sandbox.host })} as={RouterLink}>
              <MonoText value={sandbox.host} />
            </Link>
          ) : (
            EMPTY_VALUE
          ),
        },
        { label: "Outbound", value: SANDBOX_NETWORK_TO_LABEL_MAP[sandbox.network] },
        { label: "Stop when idle", value: formatSandboxIdleStop(sandbox.idleTimeoutMs) },
        {
          label: "Resources",
          value: (
            <Flex gap={4}>
              <Chip
                icon={CpuIcon}
                label={`${formatCount(sandbox.resources?.vcpus)} vCPU`}
                size={ChipSize.SMALL}
              />
              <Chip
                icon={MemoryIcon}
                label={`${formatMemory(sandbox.resources?.memoryMib ?? 0)} memory`}
                size={ChipSize.SMALL}
              />
              <Chip
                icon={HardDrivesIcon}
                label={`${formatMemory(sandbox.diskMib)} disk`}
                size={ChipSize.SMALL}
              />
            </Flex>
          ),
        },
      ]}
    />
  </SandboxPagePanelSection>
);

export default SandboxPagePanelDetails;
