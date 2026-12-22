import type { FC } from "react";

import { createFileRoute } from "@tanstack/react-router";

import AlchemyLayout from "@/module/AlchemyLayout";
import { alchemyLayoutRouteOptions } from "@/module/routes";

import { getSocketUrl } from "@/host/api/transport";
import AppLayoutAccountMenu from "@/host/layouts/app/AppLayoutAccountMenu";
import { getHostRuntimeConfig } from "@/host/utils";

const HOST_RUNTIME_CONFIG = getHostRuntimeConfig();

const HostAlchemyLayout: FC = () => (
  <AlchemyLayout
    sidebarFooter={<AppLayoutAccountMenu />}
    productUrls={HOST_RUNTIME_CONFIG.products}
    getSocketUrl={getSocketUrl}
  />
);

export const Route = createFileRoute("/_app/_alchemy")({
  ...alchemyLayoutRouteOptions,
  component: HostAlchemyLayout,
});
