import type { FC } from "react";

import { notFound } from "@tanstack/react-router";

import Flex from "@galaxy-io/dls/layout/Flex";
import PageLayout from "@galaxy-io/dls/layout/PageLayout";
import ResizablePanels, { ResizablePanel } from "@galaxy-io/dls/layout/ResizablePanels";
import { Orientation } from "@galaxy-io/dls/theme/enums";

import SandboxPageDetails from "@/pages/sandboxes/components/details/SandboxPageDetails";
import SandboxPageActions from "@/pages/sandboxes/components/header/SandboxPageActions";
import SandboxPageBanner from "@/pages/sandboxes/components/header/SandboxPageBanner";
import SandboxPageHeading from "@/pages/sandboxes/components/header/SandboxPageHeading";
import SandboxPageTerminal from "@/pages/sandboxes/components/terminal/SandboxPageTerminal";
import {
  SANDBOX_PAGE_DETAILS_DEFAULT_WIDTH,
  SANDBOX_PAGE_DETAILS_MAX_WIDTH,
  SANDBOX_PAGE_DETAILS_MIN_WIDTH,
  SANDBOX_PAGE_STORAGE_KEY,
} from "@/pages/sandboxes/constants";

import { useSandboxParams } from "@/module/hooks";

import { createGetSandboxInput, useSuspenseGetSandboxQuery } from "@/api/queries/sandboxes";

const SandboxPage: FC = () => {
  const { id } = useSandboxParams();

  const { data } = useSuspenseGetSandboxQuery({ input: createGetSandboxInput(id) });
  const sandbox = data.sandbox;

  if (!sandbox) {
    throw notFound();
  }

  return (
    <PageLayout
      header={<SandboxPageHeading sandbox={sandbox} />}
      actions={<SandboxPageActions sandbox={sandbox} />}
      banner={<SandboxPageBanner sandbox={sandbox} />}
    >
      <Flex grow={1} minHeight={0}>
        <ResizablePanels
          orientation={Orientation.HORIZONTAL}
          storageKey={SANDBOX_PAGE_STORAGE_KEY}
          hasDividers
        >
          <ResizablePanel
            id="details"
            defaultValue={SANDBOX_PAGE_DETAILS_DEFAULT_WIDTH}
            min={SANDBOX_PAGE_DETAILS_MIN_WIDTH}
            max={SANDBOX_PAGE_DETAILS_MAX_WIDTH}
            ariaLabel="Details"
          >
            <SandboxPageDetails sandbox={sandbox} />
          </ResizablePanel>
          <ResizablePanel id="terminal">
            <SandboxPageTerminal sandbox={sandbox} />
          </ResizablePanel>
        </ResizablePanels>
      </Flex>
    </PageLayout>
  );
};

export default SandboxPage;
