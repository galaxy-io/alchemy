import type { FC } from "react";

import { ChipSize } from "@galaxy-io/dls/chips/Chip";
import Flex, { AlignItems, FlexDirection, FlexVariant } from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextVariant, TextWeight } from "@galaxy-io/dls/text/Text";
import { Radius } from "@galaxy-io/dls/theme/enums";

import type { Function as AlchemyFunction, FunctionVersion } from "@/gen/functions/v1/functions_pb";

import FunctionRuntimeIcon from "@/components/functions/FunctionRuntimeIcon";
import { useFunctionVersionRuntime } from "@/components/functions/hooks/useFunctionVersionRuntime";
import IconTile from "@/components/IconTile";

import FunctionVersionChip from "@/pages/functions/components/FunctionVersionChip";
import { INVOKE_FUNCTION_MODAL_ICON_SIZE } from "@/pages/functions/components/invoke/constants";

interface InvokeFunctionModalSummaryProps {
  alchemyFunction: AlchemyFunction;
  version: FunctionVersion;
}

const InvokeFunctionModalSummary: FC<InvokeFunctionModalSummaryProps> = ({
  alchemyFunction,
  version,
}) => {
  const runtime = useFunctionVersionRuntime(version);

  return (
    <Flex
      alignItems={AlignItems.CENTER}
      gap={12}
      padding={12}
      shrink={0}
      variant={FlexVariant.PRIMARY}
      hasBorder
      radius={Radius.LG}
    >
      {runtime && (
        <IconTile>
          <FunctionRuntimeIcon runtime={runtime} size={INVOKE_FUNCTION_MODAL_ICON_SIZE} />
        </IconTile>
      )}
      <Flex direction={FlexDirection.COLUMN} grow={1} minWidth={0}>
        <Text weight={TextWeight.MEDIUM} lineClamp={1}>
          {alchemyFunction.name}
        </Text>
        {alchemyFunction.description && (
          <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY} lineClamp={1}>
            {alchemyFunction.description}
          </Text>
        )}
      </Flex>
      <FunctionVersionChip version={version.version} size={ChipSize.MEDIUM} />
    </Flex>
  );
};

export default InvokeFunctionModalSummary;
