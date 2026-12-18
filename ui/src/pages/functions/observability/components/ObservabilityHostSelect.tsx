import type { FC } from "react";

import SelectInput from "@galaxy-io/dls/inputs/SelectInput";
import Box from "@galaxy-io/dls/layout/Box";

import { OBSERVABILITY_HOST_SELECT_WIDTH } from "@/pages/functions/observability/constants";

import { useAlchemySearchUpdate, useObservabilitySearch } from "@/module/hooks";
import type { ObservabilitySearch } from "@/module/schemas";

import { useListHostsQuery } from "@/api/queries/hosts";

const ObservabilityHostSelect: FC = () => {
  const { host } = useObservabilitySearch();
  const updateSearch = useAlchemySearchUpdate<ObservabilitySearch>();
  const { data } = useListHostsQuery();

  const handleChange = (next: string | null) => {
    void updateSearch((prev) => ({ ...prev, host: next ?? undefined }), { replace: true });
  };

  return (
    <Box width={OBSERVABILITY_HOST_SELECT_WIDTH}>
      <SelectInput
        fillWidth
        options={(data?.hosts ?? []).map(({ hostname }) => ({ id: hostname, label: hostname }))}
        value={host ?? null}
        onChange={handleChange}
        isClearable
        placeholder="All hosts"
        ariaLabel="Host"
      />
    </Box>
  );
};

export default ObservabilityHostSelect;
