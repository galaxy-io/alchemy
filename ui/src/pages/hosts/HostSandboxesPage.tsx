import { type FC, useMemo } from "react";

import { PlusIcon } from "@phosphor-icons/react";

import Button, { ButtonSize } from "@galaxy-io/dls/buttons/Button";
import BigNumber from "@galaxy-io/dls/charts/BigNumber";
import BigNumberGroup, { BigNumberGroupVariant } from "@galaxy-io/dls/charts/BigNumberGroup";
import Box from "@galaxy-io/dls/layout/Box";
import EmptyLayout from "@galaxy-io/dls/layout/EmptyLayout";
import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";
import { FontFamily } from "@galaxy-io/dls/theme/enums";

import SectionHeader from "@/components/SectionHeader";
import SandboxTerminalEmptyGraphic from "@/components/sandboxes/SandboxTerminalEmptyGraphic";
import SandboxesGroupedTable from "@/components/sandboxes/table/SandboxesGroupedTable";
import { SandboxesTableVariant } from "@/components/sandboxes/table/types";
import {
  isSandboxActive,
  sumSandboxDiskMib,
  sumSandboxMemoryMib,
  sumSandboxVcpus,
} from "@/components/sandboxes/utils";
import ScrollFill from "@/components/scroll/ScrollFill";

import { ALCHEMY_SANDBOX_CREATE_TITLE } from "@/module/constants";
import { useAlchemyFlowOpen, useHostParams } from "@/module/hooks";
import { Flow } from "@/module/types";

import { createGetHostInput, useSuspenseGetHostQuery } from "@/api/queries/hosts";
import {
  createListSandboxesInput,
  useSuspenseAllSandboxesQuery,
  useSuspenseListSandboxesInfiniteQuery,
} from "@/api/queries/sandboxes";

import { formatCount, formatMemory } from "@/utils/format";

interface SandboxMetricValueProps {
  value: string;
  caption?: string;
}

const SandboxMetricValue: FC<SandboxMetricValueProps> = ({ value, caption }) => (
  <Flex alignItems={AlignItems.BASELINE} gap={8} minWidth={0}>
    <Text size={TextSize.HEADING_MD} family={FontFamily.MONO} isTabular>
      {value}
    </Text>
    {caption && (
      <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY} lineClamp={1}>
        {caption}
      </Text>
    )}
  </Flex>
);

const HostSandboxesPage: FC = () => {
  const { id } = useHostParams();
  const openFlow = useAlchemyFlowOpen();
  const { data: hostData } = useSuspenseGetHostQuery({ input: createGetHostInput(id) });
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useSuspenseListSandboxesInfiniteQuery({ input: createListSandboxesInput({}, id) });
  const { data: hostSandboxes } = useSuspenseAllSandboxesQuery(id);
  const sandboxes = useMemo(() => data.pages.flatMap((page) => page.sandboxes), [data.pages]);
  const host = hostData.host;

  if (!host) {
    return null;
  }

  const activeSandboxes = hostSandboxes.filter(isSandboxActive);
  const total = data.pages[0]?.pagination?.total ?? sandboxes.length;

  return (
    <ScrollFill
      lead={
        <Box padding={16}>
          <BigNumberGroup
            ariaLabel="Sandbox metrics"
            variant={BigNumberGroupVariant.PRIMARY}
            hasBorder
            fillWidth
            primary={
              <BigNumber
                label="Sandboxes running"
                value={
                  <SandboxMetricValue
                    value={formatCount(activeSandboxes.length)}
                    caption={`/ ${formatCount(total)} on this host`}
                  />
                }
              />
            }
          >
            <BigNumber
              label="Stopped"
              value={
                <SandboxMetricValue
                  value={formatCount(hostSandboxes.length - activeSandboxes.length)}
                />
              }
            />
            <BigNumber
              label="vCPU reserved"
              value={
                <SandboxMetricValue
                  value={formatCount(sumSandboxVcpus(activeSandboxes))}
                  caption={`/ ${formatCount(Number(host.vcpus))}`}
                />
              }
            />
            <BigNumber
              label="Memory reserved"
              value={
                <SandboxMetricValue
                  value={formatMemory(sumSandboxMemoryMib(activeSandboxes))}
                  caption={`/ ${formatMemory(host.memoryMib)}`}
                />
              }
            />
            <BigNumber
              label="Disk allocated"
              value={<SandboxMetricValue value={formatMemory(sumSandboxDiskMib(hostSandboxes))} />}
            />
          </BigNumberGroup>
        </Box>
      }
    >
      <SectionHeader label="Sandboxes" count={total} />
      <SandboxesGroupedTable
        sandboxes={sandboxes}
        variant={SandboxesTableVariant.HOST}
        emptyState={
          <EmptyLayout
            graphic={<SandboxTerminalEmptyGraphic />}
            header="No sandboxes on this host"
            description="New sandboxes go to the least busy host"
            actions={
              <Button
                label={ALCHEMY_SANDBOX_CREATE_TITLE}
                icon={PlusIcon}
                size={ButtonSize.LARGE}
                onClick={() => openFlow(Flow.CREATE_SANDBOX)}
              />
            }
          />
        }
        onEndReached={hasNextPage && !isFetchingNextPage ? () => void fetchNextPage() : undefined}
      />
    </ScrollFill>
  );
};

export default HostSandboxesPage;
