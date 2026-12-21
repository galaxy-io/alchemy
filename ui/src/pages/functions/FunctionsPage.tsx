import { type FC, type RefObject, useMemo } from "react";

import { ArrowLeftIcon, FunctionIcon, MagnifyingGlassIcon, PlusIcon } from "@phosphor-icons/react";

import Button, { ButtonSize, ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import { useEndReached } from "@galaxy-io/dls/hooks/useEndReached";
import Box from "@galaxy-io/dls/layout/Box";
import EmptyLayout from "@galaxy-io/dls/layout/EmptyLayout";
import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import Grid from "@galaxy-io/dls/layout/Grid";
import PageLayout from "@galaxy-io/dls/layout/PageLayout";
import ScrollArea from "@galaxy-io/dls/layout/ScrollArea";

import { FUNCTION_CREATE_TITLE } from "@/components/functions/constants";
import ListSearch from "@/components/ListSearch";
import NavHeading from "@/components/NavHeading";
import RouterLink from "@/components/RouterLink";

import { FUNCTION_CARD_GRID_MIN_WIDTH } from "@/pages/functions/components/card/constants";
import FunctionCard from "@/pages/functions/components/card/FunctionCard";
import { useFunctionCardMetrics } from "@/pages/functions/hooks/useFunctionCardMetrics";
import { useFunctionHosts } from "@/pages/functions/hooks/useFunctionHosts";

import { useAlchemyFlowOpen, useFunctionsSearch } from "@/module/hooks";
import { AlchemyPath, createAlchemyHref } from "@/module/paths";
import { AlchemyNavGroup, AlchemyNavItem, Flow } from "@/module/types";

import {
  createListFunctionsInput,
  useSuspenseListFunctionsInfiniteQuery,
} from "@/api/queries/functions";
import { useListRuntimesQuery } from "@/api/queries/runtimes";

const FunctionsPage: FC = () => {
  const openFlow = useAlchemyFlowOpen();
  const search = useFunctionsSearch();
  const metricsById = useFunctionCardMetrics();
  const hostsById = useFunctionHosts();
  const { data: runtimesData } = useListRuntimesQuery();
  const runtimes = runtimesData?.runtimes ?? [];

  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useSuspenseListFunctionsInfiniteQuery({ input: createListFunctionsInput(search) });
  const functions = useMemo(() => data.pages.flatMap((page) => page.functions), [data.pages]);
  const endRef = useEndReached({
    onEndReached: hasNextPage ? () => void fetchNextPage() : undefined,
    isEnabled: !isFetchingNextPage,
    itemCount: functions.length,
  });

  const handleNewFunction = () => {
    openFlow(Flow.CREATE_FUNCTION);
  };

  const renderContent = () => {
    if (!functions.length && search.q) {
      return <EmptyLayout icon={MagnifyingGlassIcon} header="No functions match your search" />;
    }
    if (!functions.length) {
      return (
        <EmptyLayout
          icon={FunctionIcon}
          header="No functions yet"
          description="Build an image or handler with a typed contract that runs on demand"
          actions={
            <Button
              label={FUNCTION_CREATE_TITLE}
              icon={PlusIcon}
              size={ButtonSize.LARGE}
              onClick={handleNewFunction}
            />
          }
        />
      );
    }
    return (
      <ScrollArea>
        <Box padding={16}>
          <Grid
            columns={`repeat(auto-fill, minmax(${FUNCTION_CARD_GRID_MIN_WIDTH}px, 1fr))`}
            gap={12}
          >
            {functions.map((alchemyFunction) => (
              <FunctionCard
                key={alchemyFunction.id}
                alchemyFunction={alchemyFunction}
                metrics={metricsById.get(alchemyFunction.id)}
                hosts={hostsById.get(alchemyFunction.id) ?? []}
                runtimes={runtimes}
              />
            ))}
          </Grid>
          <div ref={endRef as RefObject<HTMLDivElement>} />
        </Box>
      </ScrollArea>
    );
  };

  return (
    <PageLayout
      header={
        <Flex alignItems={AlignItems.CENTER} gap={12}>
          <Button
            icon={ArrowLeftIcon}
            variant={ButtonVariant.TERTIARY}
            ariaLabel="Functions overview"
            tooltip="Functions overview"
            href={createAlchemyHref(AlchemyPath.FUNCTIONS_OVERVIEW)}
            as={RouterLink}
          />
          <NavHeading group={AlchemyNavGroup.FUNCTIONS} item={AlchemyNavItem.FUNCTIONS} />
        </Flex>
      }
      actions={<Button label={FUNCTION_CREATE_TITLE} icon={PlusIcon} onClick={handleNewFunction} />}
      toolbar={<ListSearch placeholder="Search functions" />}
    >
      {renderContent()}
    </PageLayout>
  );
};

export default FunctionsPage;
