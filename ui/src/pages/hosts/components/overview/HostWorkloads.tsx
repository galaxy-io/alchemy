import type { FC } from "react";

import { MagnifyingGlassIcon, StackIcon } from "@phosphor-icons/react";
import { match } from "ts-pattern";

import Button, { ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import ToggleInput, { ToggleInputSize } from "@galaxy-io/dls/inputs/ToggleInput";
import EmptyLayout, { EmptyLayoutSize } from "@galaxy-io/dls/layout/EmptyLayout";
import InfiniteTable from "@galaxy-io/dls/table/InfiniteTable";

import SectionHeader from "@/components/SectionHeader";
import ScrollTakeoverEmpty from "@/components/scroll/ScrollTakeoverEmpty";
import { TABLE_END_BORDER_CSS } from "@/components/table/constants";

import {
  HOST_WORKLOADS_FILTER_OPTIONS,
  HOST_WORKLOADS_TABLE_COLUMNS,
} from "@/pages/hosts/components/overview/constants";
import { HOST_DEFAULT_WORKLOAD_FILTER } from "@/pages/hosts/constants";
import { HostsSlotKind, type HostsWorkload } from "@/pages/hosts/types";
import { filterHostsWorkloads } from "@/pages/hosts/utils";

import {
  useAlchemyNavigate,
  useAlchemySearchParamChange,
  useHostOverviewSearch,
} from "@/module/hooks";
import { AlchemyPath } from "@/module/paths";
import type { HostOverviewSearch } from "@/module/schemas";

interface HostWorkloadsProps {
  workloads: HostsWorkload[];
}

const HostWorkloads: FC<HostWorkloadsProps> = ({ workloads }) => {
  const navigate = useAlchemyNavigate();
  const { workload } = useHostOverviewSearch();
  const handleFilterChange = useAlchemySearchParamChange<HostOverviewSearch, "workload">(
    "workload",
    HOST_DEFAULT_WORKLOAD_FILTER,
  );
  const rows = filterHostsWorkloads(workloads, workload);

  const handleClear = () => {
    handleFilterChange(HOST_DEFAULT_WORKLOAD_FILTER);
  };

  const handleRowClick = (row: HostsWorkload) => {
    match(row)
      .with({ kind: HostsSlotKind.FUNCTION }, ({ instance }) =>
        navigate({ to: AlchemyPath.FUNCTION, params: { id: instance.functionId } }),
      )
      .with({ kind: HostsSlotKind.SANDBOX }, ({ sandbox }) =>
        navigate({ to: AlchemyPath.SANDBOX, params: { id: sandbox.id } }),
      )
      .exhaustive();
  };

  return (
    <>
      <SectionHeader
        label="Workloads"
        count={rows.length}
        actions={
          <ToggleInput
            ariaLabel="Workload type"
            size={ToggleInputSize.SMALL}
            options={HOST_WORKLOADS_FILTER_OPTIONS}
            value={workload}
            onChange={handleFilterChange}
          />
        }
      />
      <InfiniteTable<HostsWorkload>
        ariaLabel="Workloads"
        className={TABLE_END_BORDER_CSS}
        columns={HOST_WORKLOADS_TABLE_COLUMNS}
        data={rows}
        getRowId={(row) => row.id}
        onRowClick={handleRowClick}
        emptyState={
          <ScrollTakeoverEmpty>
            {workloads.length ? (
              <EmptyLayout
                size={EmptyLayoutSize.SMALL}
                icon={MagnifyingGlassIcon}
                header="No workloads match"
                actions={
                  <Button
                    label="Clear filters"
                    variant={ButtonVariant.SECONDARY}
                    onClick={handleClear}
                  />
                }
              />
            ) : (
              <EmptyLayout
                size={EmptyLayoutSize.SMALL}
                icon={StackIcon}
                header="Nothing is running on this host"
                description="Placed functions and sandboxes appear here"
              />
            )}
          </ScrollTakeoverEmpty>
        }
      />
    </>
  );
};

export default HostWorkloads;
