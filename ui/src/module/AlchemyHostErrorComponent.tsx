import type { FC } from "react";

import { Code, ConnectError } from "@connectrpc/connect";
import type { ErrorComponentProps } from "@tanstack/react-router";

import HostNotFoundPage from "@/pages/hosts/HostNotFoundPage";

import AlchemyErrorComponent from "@/module/AlchemyErrorComponent";

const AlchemyHostErrorComponent: FC<ErrorComponentProps> = (props) =>
  props.error instanceof ConnectError && props.error.code === Code.NotFound ? (
    <HostNotFoundPage />
  ) : (
    <AlchemyErrorComponent {...props} />
  );

export default AlchemyHostErrorComponent;
