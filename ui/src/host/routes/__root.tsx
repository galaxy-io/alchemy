import type { FC } from "react";

import { styled } from "@linaria/react";
import { createRootRoute, Outlet } from "@tanstack/react-router";

import { t } from "@galaxy-io/dls/theme/tokens/t";

import { identity } from "@/host/identity/routes";
import RootErrorComponent from "@/host/RootErrorComponent";

const RootComponentWrapper = styled.div`
  display: flex;
  flex-direction: column;

  height: 100vh;
  width: 100vw;
  background-color: ${t.color.background.base};

  ::selection {
    background-color: ${t.color.background.blue};
  }
`;

const RootComponent: FC = () => {
  return (
    <RootComponentWrapper>
      <Outlet />
    </RootComponentWrapper>
  );
};

export const Route = createRootRoute({
  beforeLoad: identity.loadConfig,
  errorComponent: RootErrorComponent,
  component: RootComponent,
});
