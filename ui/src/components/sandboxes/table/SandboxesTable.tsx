import type { FC } from "react";

import { TerminalWindowIcon } from "@phosphor-icons/react";

import EmptyLayout from "@galaxy-io/dls/layout/EmptyLayout";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import InfiniteTable from "@galaxy-io/dls/table/InfiniteTable";

import type { Sandbox } from "@/gen/sandboxes/v1/sandboxes_pb";

import { useSandboxActions } from "@/components/sandboxes/hooks/useSandboxActions";
import SandboxDeleteDialog from "@/components/sandboxes/SandboxDeleteDialog";
import { SANDBOXES_TABLE_VARIANT_TO_COLUMNS_MAP } from "@/components/sandboxes/table/constants";
import SandboxesTableRowActions from "@/components/sandboxes/table/SandboxesTableRowActions";
import { SandboxesTableVariant } from "@/components/sandboxes/table/types";
import { TABLE_END_BORDER_CSS } from "@/components/table/constants";

import { useAlchemyNavigate } from "@/module/hooks";
import { AlchemyPath } from "@/module/paths";

const SANDBOXES_TABLE_HEADERLESS_PROPS = { hasHeader: false } as const;
const SANDBOXES_TABLE_FILL_PROPS = { grow: 1, basis: 0, minHeight: 0 };

interface SandboxesTableProps {
  sandboxes: Sandbox[];
  variant?: SandboxesTableVariant;
  ariaLabel?: string;
  hasHeader?: boolean;
  isNatural?: boolean;
  hasEndBorder?: boolean;
  onEndReached?: () => void;
}

const SandboxesTable: FC<SandboxesTableProps> = ({
  sandboxes,
  variant = SandboxesTableVariant.LIST,
  ariaLabel = "Sandboxes",
  hasHeader = true,
  isNatural = false,
  hasEndBorder = true,
  onEndReached,
}) => {
  const navigate = useAlchemyNavigate();
  const { handleStart, handleStop, deleteConfirm } = useSandboxActions();

  const handleRowClick = (sandbox: Sandbox) => {
    void navigate({ to: AlchemyPath.SANDBOX, params: { id: sandbox.id } });
  };

  return (
    <>
      <Flex
        direction={FlexDirection.COLUMN}
        {...(isNatural ? {} : SANDBOXES_TABLE_FILL_PROPS)}
        fillWidth
      >
        <InfiniteTable<Sandbox>
          ariaLabel={ariaLabel}
          className={hasEndBorder ? TABLE_END_BORDER_CSS : undefined}
          {...(hasHeader ? {} : SANDBOXES_TABLE_HEADERLESS_PROPS)}
          columns={SANDBOXES_TABLE_VARIANT_TO_COLUMNS_MAP[variant]}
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
