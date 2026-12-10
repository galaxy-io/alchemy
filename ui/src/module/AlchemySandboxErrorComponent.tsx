import type { FC } from "react";

import { Code, ConnectError } from "@connectrpc/connect";
import type { ErrorComponentProps } from "@tanstack/react-router";

import SandboxNotFoundPage from "@/pages/sandboxes/SandboxNotFoundPage";

import AlchemyErrorComponent from "@/module/AlchemyErrorComponent";

const AlchemySandboxErrorComponent: FC<ErrorComponentProps> = (props) =>
  props.error instanceof ConnectError && props.error.code === Code.NotFound ? (
    <SandboxNotFoundPage />
  ) : (
    <AlchemyErrorComponent {...props} />
  );

export default AlchemySandboxErrorComponent;
