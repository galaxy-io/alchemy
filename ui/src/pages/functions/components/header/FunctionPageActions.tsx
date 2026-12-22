import type { FC } from "react";

import { PlayIcon, PlusIcon } from "@phosphor-icons/react";

import Button, { ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import { IconWeight } from "@galaxy-io/dls/icons/Icon";

import {
  type Function as AlchemyFunction,
  FunctionVersionStatus,
} from "@/gen/functions/v1/functions_pb";

import { useFunctionVersion } from "@/pages/functions/hooks/useFunctionVersion";

import { useAlchemyFlowOpen } from "@/module/hooks";
import { Flow } from "@/module/types";

interface FunctionPageActionsProps {
  alchemyFunction: AlchemyFunction;
}

const FunctionPageActions: FC<FunctionPageActionsProps> = ({ alchemyFunction }) => {
  const openFlow = useAlchemyFlowOpen();
  const version = useFunctionVersion();
  const isReady = version?.status === FunctionVersionStatus.READY;

  return (
    <>
      <Button
        label="New version"
        icon={PlusIcon}
        variant={ButtonVariant.SECONDARY}
        onClick={() => openFlow(Flow.CREATE_FUNCTION_VERSION, { functionId: alchemyFunction.id })}
      />
      <Button
        label="Invoke"
        icon={PlayIcon}
        iconWeight={IconWeight.FILL}
        isDisabled={!isReady}
        tooltip={isReady ? undefined : "Only a ready version can be invoked"}
        onClick={() =>
          openFlow(Flow.INVOKE_FUNCTION, {
            functionId: alchemyFunction.id,
            functionVersion: version?.version,
          })
        }
      />
    </>
  );
};

export default FunctionPageActions;
