import { type FC, useMemo } from "react";

import BigNumber from "@galaxy-io/dls/charts/BigNumber";
import BigNumberGroup, { BigNumberGroupVariant } from "@galaxy-io/dls/charts/BigNumberGroup";
import Box from "@galaxy-io/dls/layout/Box";
import ScrollArea from "@galaxy-io/dls/layout/ScrollArea";

import SectionHeader from "@/components/SectionHeader";
import SandboxesGroupedTable from "@/components/sandboxes/table/SandboxesGroupedTable";
import { SandboxesTableVariant } from "@/components/sandboxes/table/types";
import { isSandboxActive, sumSandboxDiskMib } from "@/components/sandboxes/utils";

import { useHostParams } from "@/module/hooks";

import { createGetHostInput, useSuspenseGetHostQuery } from "@/api/queries/hosts";
import {
  createHostSandboxesInput,
  createListSandboxesInput,
  useSuspenseListSandboxesInfiniteQuery,
  useSuspenseListSandboxesQuery,
} from "@/api/queries/sandboxes";

import { formatCount, formatMemory } from "@/utils/format";

const HostSandboxesPage: FC = () => {
  const { id } = useHostParams();
  const { data: hostData } = useSuspenseGetHostQuery({ input: createGetHostInput(id) });
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useSuspenseListSandboxesInfiniteQuery({ input: createListSandboxesInput({}, id) });
  const { data: hostSandboxesData } = useSuspenseListSandboxesQuery({
    input: createHostSandboxesInput(id),
  });
  const sandboxes = useMemo(() => data.pages.flatMap((page) => page.sandboxes), [data.pages]);
  const host = hostData.host;

  if (!host) {
    return null;
  }

  const hostSandboxes = hostSandboxesData.sandboxes;
  const total = data.pages[0]?.pagination?.total ?? sandboxes.length;

  return (
    <ScrollArea>
      <Box padding={16}>
        <BigNumberGroup
          ariaLabel="Sandbox metrics"
          variant={BigNumberGroupVariant.PRIMARY}
          hasBorder
          fillWidth
          primary={
            <BigNumber
              label="Sandboxes running"
              value={formatCount(host.sandboxes)}
              description={`of ${formatCount(total)} on this host`}
            />
          }
        >
          <BigNumber
            label="Stopped"
            value={formatCount(hostSandboxes.filter((sandbox) => !isSandboxActive(sandbox)).length)}
          />
          <BigNumber
            label="vCPU reserved"
            value={formatCount(Number(host.sandboxVcpus))}
            description={`of ${formatCount(Number(host.vcpus))}`}
          />
          <BigNumber
            label="Memory reserved"
            value={formatMemory(host.sandboxMemoryMib)}
            description={`of ${formatMemory(host.memoryMib)}`}
          />
          <BigNumber
            label="Disk allocated"
            value={formatMemory(sumSandboxDiskMib(hostSandboxes))}
          />
        </BigNumberGroup>
      </Box>
      <SectionHeader label="Sandboxes" count={total} />
      <SandboxesGroupedTable
        sandboxes={sandboxes}
        variant={SandboxesTableVariant.HOST}
        emptyHeader="No sandboxes on this host"
        onEndReached={hasNextPage && !isFetchingNextPage ? () => void fetchNextPage() : undefined}
      />
    </ScrollArea>
  );
};

export default HostSandboxesPage;
