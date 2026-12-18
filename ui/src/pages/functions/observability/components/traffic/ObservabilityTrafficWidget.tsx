import { type FC, useMemo } from "react";

import Heatmap from "@galaxy-io/dls/charts/Heatmap";
import SelectInput, {
  SelectInputSize,
  SelectInputVariant,
} from "@galaxy-io/dls/inputs/SelectInput";
import Box from "@galaxy-io/dls/layout/Box";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import FlexItem from "@galaxy-io/dls/layout/FlexItem";

import { METRIC_GROUP_SELECT_WIDTH } from "@/components/metrics/constants";
import MetricCard from "@/components/metrics/MetricCard";

import {
  OBSERVABILITY_TRAFFIC_DAYS,
  OBSERVABILITY_TRAFFIC_FILL_OPTIONS,
  OBSERVABILITY_TRAFFIC_FILL_TO_CHART_PALETTE_MAP,
  OBSERVABILITY_TRAFFIC_FILL_TO_COLOR_MAP,
  OBSERVABILITY_TRAFFIC_FILL_TO_LABEL_MAP,
  OBSERVABILITY_TRAFFIC_FILL_TO_NOUN_MAP,
  OBSERVABILITY_TRAFFIC_GRANULARITY,
  OBSERVABILITY_TRAFFIC_HOURS,
} from "@/pages/functions/observability/components/traffic/constants";
import ObservabilityTrafficLegend from "@/pages/functions/observability/components/traffic/ObservabilityTrafficLegend";
import {
  createObservabilityTrafficCells,
  createObservabilityTrafficInput,
  formatObservabilityTrafficLabel,
} from "@/pages/functions/observability/components/traffic/utils";
import {
  OBSERVABILITY_CHART_HEIGHT,
  OBSERVABILITY_DEFAULT_TRAFFIC_FILL,
} from "@/pages/functions/observability/constants";
import { useObservabilityBucketStart } from "@/pages/functions/observability/hooks/useObservabilityBucketStart";
import { ObservabilityTrafficFill } from "@/pages/functions/observability/types";

import { useAlchemySearchParamChange, useObservabilitySearch } from "@/module/hooks";
import type { ObservabilitySearch } from "@/module/schemas";

import { useQueryTimeseriesQuery } from "@/api/queries/metrics";

import { formatCount } from "@/utils/format";

const ObservabilityTrafficWidget: FC = () => {
  const { traffic: fill, host } = useObservabilitySearch();
  const handleFillChange = useAlchemySearchParamChange<ObservabilitySearch, "traffic">(
    "traffic",
    OBSERVABILITY_DEFAULT_TRAFFIC_FILL,
  );
  const bucketStartMs = useObservabilityBucketStart(OBSERVABILITY_TRAFFIC_GRANULARITY);
  const { data, isLoading } = useQueryTimeseriesQuery({
    input: createObservabilityTrafficInput(bucketStartMs, fill, host),
    options: { placeholderData: (previous) => previous },
  });

  const { cells, total } = useMemo(
    () => createObservabilityTrafficCells(data?.series ?? []),
    [data],
  );

  return (
    <MetricCard
      label="Traffic"
      value={formatCount(total)}
      caption={OBSERVABILITY_TRAFFIC_FILL_TO_NOUN_MAP[fill]}
      chartHeight={OBSERVABILITY_CHART_HEIGHT}
      actions={
        <Box width={METRIC_GROUP_SELECT_WIDTH}>
          <SelectInput
            fillWidth
            options={OBSERVABILITY_TRAFFIC_FILL_OPTIONS}
            value={fill === ObservabilityTrafficFill.VOLUME ? null : fill}
            size={SelectInputSize.SMALL}
            variant={SelectInputVariant.PRIMARY}
            onChange={(id) => handleFillChange(id ?? ObservabilityTrafficFill.VOLUME)}
            isClearable
            placeholder="All"
            ariaLabel="Show"
          />
        </Box>
      }
    >
      <Flex direction={FlexDirection.COLUMN} gap={12} height="100%">
        <FlexItem grow={1} basis={0} minHeight={0}>
          <Heatmap
            ariaLabel={`${OBSERVABILITY_TRAFFIC_FILL_TO_LABEL_MAP[fill]} by weekday and hour, last 7 days`}
            cells={cells}
            rows={OBSERVABILITY_TRAFFIC_DAYS}
            columns={OBSERVABILITY_TRAFFIC_HOURS}
            color={OBSERVABILITY_TRAFFIC_FILL_TO_CHART_PALETTE_MAP[fill]}
            labelFormatter={formatObservabilityTrafficLabel}
            valueFormatter={formatCount}
            hasLegend={false}
            isLoading={isLoading}
          />
        </FlexItem>
        <ObservabilityTrafficLegend color={OBSERVABILITY_TRAFFIC_FILL_TO_COLOR_MAP[fill]} />
      </Flex>
    </MetricCard>
  );
};

export default ObservabilityTrafficWidget;
