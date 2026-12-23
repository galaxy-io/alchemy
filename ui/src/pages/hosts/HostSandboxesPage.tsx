import { type FC, type PropsWithChildren, useMemo } from "react";

import { PlusIcon } from "@phosphor-icons/react";

import Button, { ButtonSize } from "@galaxy-io/dls/buttons/Button";
import BigNumber from "@galaxy-io/dls/charts/BigNumber";
import BigNumberGroup, { BigNumberGroupVariant } from "@galaxy-io/dls/charts/BigNumberGroup";
import Box from "@galaxy-io/dls/layout/Box";
import EmptyLayout from "@galaxy-io/dls/layout/EmptyLayout";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";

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

const SandboxMetricSuffix: FC<PropsWithChildren> = ({ children }) => (
  <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY} lineClamp={1}>
    {children}
  </Text>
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
                label="Running"
                value={formatCount(activeSandboxes.length)}
                suffix={
                  <SandboxMetricSuffix>{`/ ${formatCount(total)} on this host`}</SandboxMetricSuffix>
                }
              />
            }
          >
            <BigNumber
              label="Stopped"
              value={formatCount(hostSandboxes.length - activeSandboxes.length)}
            />
            <BigNumber
              label="vCPU reserved"
              value={formatCount(sumSandboxVcpus(activeSandboxes))}
              suffix={
                <SandboxMetricSuffix>{`/ ${formatCount(Number(host.vcpus))}`}</SandboxMetricSuffix>
              }
            />
            <BigNumber
              label="Memory reserved"
              value={formatMemory(sumSandboxMemoryMib(activeSandboxes))}
              suffix={
                <SandboxMetricSuffix>{`/ ${formatMemory(host.memoryMib)}`}</SandboxMetricSuffix>
              }
            />
            <BigNumber
              label="Disk allocated"
              value={formatMemory(sumSandboxDiskMib(hostSandboxes))}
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
