import type { FC, RefObject } from "react";

import { TerminalWindowIcon } from "@phosphor-icons/react";

import { useEndReached } from "@galaxy-io/dls/hooks/useEndReached";
import EmptyLayout, { EmptyLayoutSize } from "@galaxy-io/dls/layout/EmptyLayout";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import SandboxesTable from "@/components/sandboxes/table/SandboxesTable";
import SandboxesTableGroup from "@/components/sandboxes/table/SandboxesTableGroup";
import SandboxesTableGroupHeader from "@/components/sandboxes/table/SandboxesTableGroupHeader";
import type { SandboxesTableVariant } from "@/components/sandboxes/table/types";
import { isSandboxActive } from "@/components/sandboxes/utils";

interface SandboxesGroupedTableProps {
  sandboxes: Sandbox[];
  variant: SandboxesTableVariant;
  emptyHeader: string;
  onEndReached?: () => void;
}

const SandboxesGroupedTable: FC<SandboxesGroupedTableProps> = ({
  sandboxes,
  variant,
  emptyHeader,
  onEndReached,
}) => {
  const endRef = useEndReached({
    onEndReached,
    isEnabled: onEndReached !== undefined,
    itemCount: sandboxes.length,
  });

  if (!sandboxes.length) {
    return (
      <EmptyLayout size={EmptyLayoutSize.SMALL} icon={TerminalWindowIcon} header={emptyHeader} />
    );
  }

  const groups = [
    { label: "Active", sandboxes: sandboxes.filter(isSandboxActive) },
    { label: "Inactive", sandboxes: sandboxes.filter((sandbox) => !isSandboxActive(sandbox)) },
  ].filter((group) => group.sandboxes.length > 0);

  return (
    <Flex direction={FlexDirection.COLUMN} fillWidth>
      {groups.map((group, index) => (
        <SandboxesTableGroup
          key={group.label}
          hasColumns={index === 0}
          header={
            <SandboxesTableGroupHeader
              label={group.label}
              count={group.sandboxes.length}
              hasDivider={index > 0}
            />
          }
        >
          <SandboxesTable
            ariaLabel={`${group.label} sandboxes`}
            sandboxes={group.sandboxes}
            variant={variant}
            hasHeader={index === 0}
            isNatural
            hasEndBorder={index === groups.length - 1}
          />
        </SandboxesTableGroup>
      ))}
      <div ref={endRef as RefObject<HTMLDivElement>} />
    </Flex>
  );
};

export default SandboxesGroupedTable;
