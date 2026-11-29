import type { FC } from "react";

import { create } from "@bufbuild/protobuf";
import { ArrowLeftIcon } from "@phosphor-icons/react";

import Button, { ButtonVariant } from "@galaxy-io/dls/buttons/Button";
import Box from "@galaxy-io/dls/layout/Box";
import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import FlexItem from "@galaxy-io/dls/layout/FlexItem";
import EditableText from "@galaxy-io/dls/text/EditableText";
import { TextSize, TextWeight } from "@galaxy-io/dls/text/Text";
import { ToastVariant } from "@galaxy-io/dls/toast/Toast";
import { useToast } from "@galaxy-io/dls/toast/useToast";

import {
  type Function as AlchemyFunction,
  type UpdateFunctionRequest,
  UpdateFunctionRequestSchema,
} from "@/gen/functions/v1/functions_pb";

import FunctionRuntimeIcon from "@/components/functions/FunctionRuntimeIcon";
import { useFunctionVersionRuntime } from "@/components/functions/hooks/useFunctionVersionRuntime";
import IconTile from "@/components/IconTile";
import RouterLink from "@/components/RouterLink";

import {
  FUNCTION_PAGE_RUNTIME_ICON_SIZE,
  FUNCTION_PAGE_RUNTIME_TILE_SIZE,
} from "@/pages/functions/components/header/constants";
import FunctionPageVersionSelect from "@/pages/functions/components/header/FunctionPageVersionSelect";
import {
  FUNCTION_DESCRIPTION_MAX_LENGTH,
  FUNCTION_NAME_MAX_LENGTH,
} from "@/pages/functions/constants";
import { useFunctionVersion } from "@/pages/functions/hooks/useFunctionVersion";
import { getFunctionNameError } from "@/pages/functions/utils";

import { AlchemyPath, createAlchemyHref } from "@/module/paths";

import { useUpdateFunctionMutation } from "@/api/queries/functions";

import { getErrorMessage } from "@/utils/errors";

interface FunctionPageHeadingProps {
  alchemyFunction: AlchemyFunction;
}

const FunctionPageHeading: FC<FunctionPageHeadingProps> = ({ alchemyFunction }) => {
  const { toast } = useToast();
  const { mutate: updateFunction } = useUpdateFunctionMutation();
  const runtime = useFunctionVersionRuntime(useFunctionVersion());

  const handleUpdate = (patch: Pick<UpdateFunctionRequest, "name" | "description">) => {
    updateFunction(
      create(UpdateFunctionRequestSchema, { functionId: alchemyFunction.id, ...patch }),
      {
        onError: (error) => {
          toast({
            header: "Save failed",
            description: getErrorMessage(error, "Failed to save function"),
            variant: ToastVariant.ERROR,
          });
        },
      },
    );
  };

  const handleRename = (value: string) => {
    const name = value.trim();
    if (name === alchemyFunction.name) return;
    const nameError = getFunctionNameError(name);
    if (nameError) {
      toast({ header: "Rename failed", description: nameError, variant: ToastVariant.ERROR });
      return;
    }
    handleUpdate({ name, description: alchemyFunction.description });
  };

  const handleDescriptionChange = (value: string) => {
    const description = value.trim();
    if (description === alchemyFunction.description) return;
    handleUpdate({ name: alchemyFunction.name, description });
  };

  return (
    <Flex alignItems={AlignItems.CENTER} gap={12} minWidth={0}>
      <Button
        icon={ArrowLeftIcon}
        variant={ButtonVariant.TERTIARY}
        ariaLabel="All functions"
        tooltip="All functions"
        href={createAlchemyHref(AlchemyPath.FUNCTIONS)}
        as={RouterLink}
      />
      {runtime && (
        <FlexItem shrink={0}>
          <IconTile size={FUNCTION_PAGE_RUNTIME_TILE_SIZE}>
            <FunctionRuntimeIcon runtime={runtime} size={FUNCTION_PAGE_RUNTIME_ICON_SIZE} />
          </IconTile>
        </FlexItem>
      )}
      <Box as="h1" minWidth={0}>
        <EditableText
          ariaLabel="Function name"
          value={alchemyFunction.name}
          onChange={handleRename}
          size={TextSize.HEADING_MD}
          weight={TextWeight.MEDIUM}
          maxLength={FUNCTION_NAME_MAX_LENGTH}
        />
      </Box>
      <FunctionPageVersionSelect alchemyFunction={alchemyFunction} />
      <FlexItem grow={1} minWidth={0}>
        <EditableText
          ariaLabel="Function description"
          value={alchemyFunction.description}
          placeholder="Add a description..."
          onChange={handleDescriptionChange}
          maxLength={FUNCTION_DESCRIPTION_MAX_LENGTH}
        />
      </FlexItem>
    </Flex>
  );
};

export default FunctionPageHeading;
