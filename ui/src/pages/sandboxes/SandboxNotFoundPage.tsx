import type { FC } from "react";

import { ArrowLeftIcon, TerminalWindowIcon } from "@phosphor-icons/react";

import Button from "@galaxy-io/dls/buttons/Button";
import ErrorLayout from "@galaxy-io/dls/layout/ErrorLayout";

import RouterLink from "@/components/RouterLink";

import { AlchemyPath, createAlchemyHref } from "@/module/paths";

const SandboxNotFoundPage: FC = () => (
  <ErrorLayout
    icon={TerminalWindowIcon}
    header="Sandbox not found"
    description="The sandbox you are looking for does not exist"
    actions={
      <Button
        label="Go back to sandboxes"
        icon={ArrowLeftIcon}
        href={createAlchemyHref(AlchemyPath.SANDBOXES)}
        as={RouterLink}
      />
    }
  />
);

export default SandboxNotFoundPage;
