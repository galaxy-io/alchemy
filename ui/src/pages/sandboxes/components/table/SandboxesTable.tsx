import type { FC } from "react";

import { TerminalWindowIcon } from "@phosphor-icons/react";

import EmptyLayout from "@galaxy-io/dls/layout/EmptyLayout";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import InfiniteTable from "@galaxy-io/dls/table/InfiniteTable";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import SandboxDeleteDialog from "@/pages/sandboxes/components/SandboxDeleteDialog";
import { SANDBOXES_TABLE_COLUMNS } from "@/pages/sandboxes/components/table/constants";
import SandboxesTableRowActions from "@/pages/sandboxes/components/table/SandboxesTableRowActions";
import { useSandboxActions } from "@/pages/sandboxes/hooks/useSandboxActions";

import { useAlchemyNavigate } from "@/module/hooks";
import { AlchemyPath } from "@/module/paths";

interface SandboxesTableProps {
  sandboxes: Sandbox[];
  onEndReached?: () => void;
}

const SandboxesTable: FC<SandboxesTableProps> = ({ sandboxes, onEndReached }) => {
  const navigate = useAlchemyNavigate();
  const { handleStart, handleStop, deleteConfirm } = useSandboxActions();

  const handleRowClick = (sandbox: Sandbox) => {
    void navigate({ to: AlchemyPath.SANDBOX, params: { id: sandbox.id } });
  };

  return (
    <>
      <Flex direction={FlexDirection.COLUMN} grow={1} basis={0} minHeight={0} fillWidth>
        <InfiniteTable<Sandbox>
          ariaLabel="Sandboxes"
          columns={SANDBOXES_TABLE_COLUMNS}
          data={sandboxes}
          getRowId={(sandbox) => sandbox.id}
          onRowClick={handleRowClick}
          onEndReached={onEndReached}
          rowActions={(sandbox) => (
            <SandboxesTableRowActions
              sandbox={sandbox}
              onStart={handleStart}
              onStop={handleStop}
              onDelete={deleteConfirm.handleOpen}
            />
          )}
          emptyState={<EmptyLayout icon={TerminalWindowIcon} header="No sandboxes" />}
        />
      </Flex>
      <SandboxDeleteDialog
        isOpen={deleteConfirm.isOpen}
        target={deleteConfirm.target}
        onClose={deleteConfirm.handleClose}
        onConfirm={deleteConfirm.handleConfirm}
      />
    </>
  );
};

export default SandboxesTable;
