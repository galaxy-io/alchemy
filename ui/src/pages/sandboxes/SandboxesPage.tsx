import { type FC, useMemo } from "react";

import {
  ArrowLeftIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  TerminalWindowIcon,
} from "@phosphor-icons/react";

import Button, { ButtonSize, ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import EmptyLayout from "@galaxy-io/dls/layout/EmptyLayout";
import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import PageLayout from "@galaxy-io/dls/layout/PageLayout";

import ListSearch from "@/components/ListSearch";
import NavHeading from "@/components/NavHeading";
import RouterLink from "@/components/RouterLink";
import SandboxesTable from "@/components/sandboxes/table/SandboxesTable";

import { ALCHEMY_SANDBOX_CREATE_TITLE } from "@/module/constants";
import { useAlchemyFlowOpen, useSandboxesSearch } from "@/module/hooks";
import { AlchemyPath, createAlchemyHref } from "@/module/paths";
import { AlchemyNavGroup, AlchemyNavItem, Flow } from "@/module/types";

import {
  createListSandboxesInput,
  useSuspenseListSandboxesInfiniteQuery,
} from "@/api/queries/sandboxes";

const SandboxesPage: FC = () => {
  const openFlow = useAlchemyFlowOpen();
  const search = useSandboxesSearch();

  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useSuspenseListSandboxesInfiniteQuery({ input: createListSandboxesInput(search) });
  const sandboxes = useMemo(() => data.pages.flatMap((page) => page.sandboxes), [data.pages]);

  const handleNewSandbox = () => {
    openFlow(Flow.CREATE_SANDBOX);
  };

  const renderContent = () => {
    if (!sandboxes.length && search.q) {
      return <EmptyLayout icon={MagnifyingGlassIcon} header="No sandboxes match your search" />;
    }
    if (!sandboxes.length) {
      return (
        <EmptyLayout
          icon={TerminalWindowIcon}
          header="No sandboxes yet"
          description="A microVM that stays up, keeps its disk and runs your commands"
          actions={
            <Button
              label={ALCHEMY_SANDBOX_CREATE_TITLE}
              icon={PlusIcon}
              size={ButtonSize.LARGE}
              onClick={handleNewSandbox}
            />
          }
        />
      );
    }
    return (
      <SandboxesTable
        sandboxes={sandboxes}
        onEndReached={hasNextPage && !isFetchingNextPage ? () => void fetchNextPage() : undefined}
      />
    );
  };

  return (
    <PageLayout
      header={
        <Flex alignItems={AlignItems.CENTER} gap={12}>
          <Button
            icon={ArrowLeftIcon}
            variant={ButtonVariant.TERTIARY}
            ariaLabel="Sandboxes overview"
            tooltip="Sandboxes overview"
            href={createAlchemyHref(AlchemyPath.SANDBOXES_OVERVIEW)}
            as={RouterLink}
          />
          <NavHeading group={AlchemyNavGroup.SANDBOXES} item={AlchemyNavItem.SANDBOXES} />
        </Flex>
      }
      actions={
        <Button label={ALCHEMY_SANDBOX_CREATE_TITLE} icon={PlusIcon} onClick={handleNewSandbox} />
      }
      toolbar={<ListSearch placeholder="Search sandboxes" />}
    >
      {renderContent()}
    </PageLayout>
  );
};

export default SandboxesPage;
