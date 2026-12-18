import type { FC } from "react";

import SelectInput, {
  SelectInputSize,
  SelectInputVariant,
} from "@galaxy-io/dls/inputs/SelectInput";
import Box from "@galaxy-io/dls/layout/Box";

import {
  METRIC_GROUP_SELECT_WIDTH,
  METRIC_GROUP_TO_LABEL_MAP,
} from "@/components/metrics/constants";
import { MetricGroup } from "@/components/metrics/types";

interface MetricGroupSelectProps {
  value: MetricGroup;
  groups: MetricGroup[];
  onChange: (group: MetricGroup) => void;
}

const MetricGroupSelect: FC<MetricGroupSelectProps> = ({ value, groups, onChange }) => (
  <Box width={METRIC_GROUP_SELECT_WIDTH}>
    <SelectInput
      fillWidth
      options={groups.map((group) => ({ id: group, label: METRIC_GROUP_TO_LABEL_MAP[group] }))}
      value={value === MetricGroup.NONE ? null : value}
      size={SelectInputSize.SMALL}
      variant={SelectInputVariant.PRIMARY}
      onChange={(id) => onChange(id ?? MetricGroup.NONE)}
      isClearable
      placeholder="Group..."
      ariaLabel="Group by"
    />
  </Box>
);

export default MetricGroupSelect;
