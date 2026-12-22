import { type FC, useMemo } from "react";

import { ArrowRightIcon, ListMagnifyingGlassIcon } from "@phosphor-icons/react";

import Button, { ButtonSize, ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import EmptyLayout, { EmptyLayoutSize } from "@galaxy-io/dls/layout/EmptyLayout";
import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";

import { INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP } from "@/components/invocations/constants";
import InvocationsTable from "@/components/invocations/table/InvocationsTable";
import RouterLink from "@/components/RouterLink";
import SectionHeader from "@/components/SectionHeader";
import ScrollTakeoverEmpty from "@/components/scroll/ScrollTakeoverEmpty";

import { createHistoryWindowInput } from "@/pages/functions/observability/components/history/utils";
import { useObservabilityBucketStart } from "@/pages/functions/observability/hooks/useObservabilityBucketStart";

import { useAlchemySearchUpdate, useObservabilitySearch } from "@/module/hooks";
import { AlchemyPath, createAlchemyHref } from "@/module/paths";
import type { ObservabilitySearch } from "@/module/schemas";

import { METRICS_REFETCH_INTERVAL } from "@/api/queries/constants";
import { useListInvocationsInfiniteQuery } from "@/api/queries/invocations";

const ObservabilityHistoryWidget: FC = () => {
  const { timeframe, invocationsBucket, invocationsStatus, invocationsFunction, host } =
    useObservabilitySearch();
  const updateSearch = useAlchemySearchUpdate<ObservabilitySearch>();
  const isFiltered =
    invocationsBucket !== undefined ||
    invocationsStatus !== undefined ||
    invocationsFunction !== undefined;

  const handleClear = () => {
    void updateSearch((prev) => ({
      ...prev,
      invocationsBucket: undefined,
      invocationsStatus: undefined,
      invocationsFunction: undefined,
    }));
  };

  const { granularity } = INVOCATIONS_TIMEFRAME_TO_CONFIG_MAP[timeframe];
  const bucketStartMs = useObservabilityBucketStart(granularity);

  const input = useMemo(
    () => ({
      functionIds: invocationsFunction === undefined ? [] : [invocationsFunction],
      statuses: invocationsStatus === undefined ? [] : [invocationsStatus],
      hosts: host === undefined ? [] : [host],
      ...createHistoryWindowInput(timeframe, bucketStartMs, invocationsBucket),
    }),
    [timeframe, bucketStartMs, invocationsBucket, invocationsStatus, invocationsFunction, host],
  );

  const { data, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useListInvocationsInfiniteQuery({
      input,
      refetchInterval: METRICS_REFETCH_INTERVAL,
    });

  return (
    <>
      <SectionHeader
        label="Invocations"
        count={data?.pages[0]?.pagination?.total}
        actions={
          <Flex alignItems={AlignItems.CENTER} gap={16}>
            {isFiltered && (
              <Button
                label="Clear filter"
                size={ButtonSize.SMALL}
                variant={ButtonVariant.TERTIARY}
                onClick={handleClear}
              />
            )}
            <Button
              label="View all"
              size={ButtonSize.SMALL}
              variant={ButtonVariant.TERTIARY}
              icon={ArrowRightIcon}
              isIconTrailing
              href={createAlchemyHref(AlchemyPath.FUNCTIONS_EVENTS)}
              as={RouterLink}
            />
          </Flex>
        }
      />
      <InvocationsTable
        invocations={data?.pages.flatMap((page) => page.invocations) ?? []}
        isLoading={isLoading || isFetchingNextPage}
        onEndReached={() => {
          if (hasNextPage) void fetchNextPage();
        }}
        emptyState={
          <ScrollTakeoverEmpty>
            <EmptyLayout
              size={EmptyLayoutSize.SMALL}
              icon={ListMagnifyingGlassIcon}
              header="No invocations in the selected timeframe"
            />
          </ScrollTakeoverEmpty>
        }
      />
    </>
  );
};

export default ObservabilityHistoryWidget;
