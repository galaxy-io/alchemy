import { type FC, useMemo } from "react";

import { MagnifyingGlassIcon, PlusIcon, TerminalWindowIcon } from "@phosphor-icons/react";

import Button, { ButtonSize } from "@galaxy-io/dls/buttons/Button";
import EmptyLayout from "@galaxy-io/dls/layout/EmptyLayout";
import PageLayout from "@galaxy-io/dls/layout/PageLayout";

import ListSearch from "@/components/ListSearch";
import NavHeading from "@/components/NavHeading";
import SandboxesTable from "@/components/sandboxes/table/SandboxesTable";

import { ALCHEMY_SANDBOX_CREATE_TITLE } from "@/module/constants";
import { useAlchemyFlowOpen, useSandboxesSearch } from "@/module/hooks";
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
      header={<NavHeading group={AlchemyNavGroup.SANDBOXES} item={AlchemyNavItem.SANDBOXES} />}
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
