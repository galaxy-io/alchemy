import type { FC } from "react";

import { notFound, Outlet } from "@tanstack/react-router";

import PageLayout from "@galaxy-io/dls/layout/PageLayout";

import HostPageActions from "@/pages/hosts/components/header/HostPageActions";
import HostPageHeading from "@/pages/hosts/components/header/HostPageHeading";
import HostPageTabs from "@/pages/hosts/components/header/HostPageTabs";

import { useHostParams } from "@/module/hooks";

import { createGetHostInput, useSuspenseGetHostQuery } from "@/api/queries/hosts";

import { isNotFoundError } from "@/utils/errors";

const HostPage: FC = () => {
  const { id } = useHostParams();

  const { data, error } = useSuspenseGetHostQuery({ input: createGetHostInput(id) });
  const host = data.host;

  if (!host || (error && isNotFoundError(error))) {
    throw notFound();
  }

  return (
    <PageLayout
      header={<HostPageHeading host={host} />}
      actions={<HostPageActions />}
      tabs={<HostPageTabs host={host} />}
    >
      <Outlet />
    </PageLayout>
  );
};

export default HostPage;
