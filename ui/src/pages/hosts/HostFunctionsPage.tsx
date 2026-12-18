import { type FC, useMemo } from "react";

import { CubeIcon, HardDrivesIcon } from "@phosphor-icons/react";

import ToggleInput, { ToggleInputSize } from "@galaxy-io/dls/inputs/ToggleInput";
import Box from "@galaxy-io/dls/layout/Box";
import EmptyLayout, { EmptyLayoutSize } from "@galaxy-io/dls/layout/EmptyLayout";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import ScrollArea from "@galaxy-io/dls/layout/ScrollArea";
import InfiniteTable from "@galaxy-io/dls/table/InfiniteTable";

import type { HostImage } from "@/gen/functions/v1/host_pb";

import SectionHeader from "@/components/SectionHeader";
import { TABLE_END_BORDER_CSS } from "@/components/table/constants";

import {
  HOST_ACTIVITY_FILTER_OPTIONS,
  HOST_IMAGES_TABLE_COLUMNS,
  HOST_INSTANCES_TABLE_COLUMNS,
} from "@/pages/hosts/components/functions/constants";
import HostFunctionsMetrics from "@/pages/hosts/components/functions/HostFunctionsMetrics";
import { HOST_DEFAULT_ACTIVITY_FILTER } from "@/pages/hosts/constants";
import { useHostInstanceRows } from "@/pages/hosts/hooks/useHostInstanceRows";
import type { HostsInstanceRow } from "@/pages/hosts/types";
import { filterHostsInstanceRows, getHostsInstances } from "@/pages/hosts/utils";

import {
  useAlchemyNavigate,
  useAlchemySearchParamChange,
  useHostFunctionsSearch,
  useHostParams,
} from "@/module/hooks";
import { AlchemyPath } from "@/module/paths";
import type { HostFunctionsSearch } from "@/module/schemas";

import { createGetHostInput, useSuspenseGetHostQuery } from "@/api/queries/hosts";
import { useSuspenseListInstancesQuery } from "@/api/queries/instances";

const HostFunctionsPage: FC = () => {
  const { id } = useHostParams();
  const { activity } = useHostFunctionsSearch();
  const navigate = useAlchemyNavigate();
  const handleActivityChange = useAlchemySearchParamChange<HostFunctionsSearch, "activity">(
    "activity",
    HOST_DEFAULT_ACTIVITY_FILTER,
  );
  const { data: hostData } = useSuspenseGetHostQuery({ input: createGetHostInput(id) });
  const { data: instancesData } = useSuspenseListInstancesQuery();
  const host = hostData.host;

  const instances = useMemo(
    () => (host ? getHostsInstances(host, instancesData.instances) : []),
    [host, instancesData],
  );
  const rows = useHostInstanceRows(id, instances);

  if (!host) {
    return null;
  }

  const visibleRows = filterHostsInstanceRows(rows, activity);

  const handleRowClick = ({ instance }: HostsInstanceRow) => {
    void navigate({ to: AlchemyPath.FUNCTION, params: { id: instance.functionId } });
  };

  return (
    <ScrollArea>
      <Box padding={16}>
        <HostFunctionsMetrics host={host} rows={rows} />
      </Box>
      <Flex direction={FlexDirection.COLUMN} fillWidth>
        <SectionHeader
          label="Function instances"
          count={visibleRows.length}
          actions={
            <ToggleInput
              ariaLabel="Activity"
              size={ToggleInputSize.SMALL}
              options={HOST_ACTIVITY_FILTER_OPTIONS}
              value={activity}
              onChange={handleActivityChange}
            />
          }
        />
        <InfiniteTable<HostsInstanceRow>
          ariaLabel="Function instances"
          columns={HOST_INSTANCES_TABLE_COLUMNS}
          data={visibleRows}
          getRowId={(row) => row.instance.id}
          onRowClick={handleRowClick}
          emptyState={
            <EmptyLayout size={EmptyLayoutSize.SMALL} icon={CubeIcon} header="No instances" />
          }
        />
        <SectionHeader label="Cached images" count={host.images.length} />
        <InfiniteTable<HostImage>
          ariaLabel="Cached images"
          className={TABLE_END_BORDER_CSS}
          columns={HOST_IMAGES_TABLE_COLUMNS}
          data={host.images}
          getRowId={(image) => image.digest}
          emptyState={
            <EmptyLayout
              size={EmptyLayoutSize.SMALL}
              icon={HardDrivesIcon}
              header="No cached images"
            />
          }
        />
      </Flex>
    </ScrollArea>
  );
};

export default HostFunctionsPage;
