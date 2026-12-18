import type { FC } from "react";

import { ArrowLeftIcon, CpuIcon } from "@phosphor-icons/react";

import Button from "@galaxy-io/dls/buttons/Button";
import ErrorLayout from "@galaxy-io/dls/layout/ErrorLayout";

import RouterLink from "@/components/RouterLink";

import { AlchemyPath, createAlchemyHref } from "@/module/paths";

const HostNotFoundPage: FC = () => (
  <ErrorLayout
    icon={CpuIcon}
    header="Host not found"
    description="The host is not sending heartbeats"
    actions={
      <Button
        label="Go back to hosts"
        icon={ArrowLeftIcon}
        href={createAlchemyHref(AlchemyPath.HOSTS)}
        as={RouterLink}
      />
    }
  />
);

export default HostNotFoundPage;
