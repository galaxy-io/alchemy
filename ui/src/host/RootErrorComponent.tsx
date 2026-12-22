import type { FC } from "react";

import { ArrowClockwiseIcon, BugIcon } from "@phosphor-icons/react";
import { type ErrorComponentProps, useRouter } from "@tanstack/react-router";

import Button from "@galaxy-io/dls/buttons/Button";
import ErrorLayout from "@galaxy-io/dls/layout/ErrorLayout";

import { IS_DEBUG } from "@/constants";

const RootErrorComponent: FC<ErrorComponentProps> = ({ error }) => {
  const router = useRouter();

  return (
    <ErrorLayout
      icon={BugIcon}
      header="Could not reach the server"
      description="Please try again later"
      detail={IS_DEBUG && error instanceof Error ? error.message : undefined}
      actions={
        <Button
          label="Try again"
          icon={ArrowClockwiseIcon}
          onClick={() => void router.invalidate()}
        />
      }
    />
  );
};

export default RootErrorComponent;
