import type { FC } from "react";

import Flex, { AlignItems, FlexDirection, JustifyContent } from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextVariant, TextWeight } from "@galaxy-io/dls/text/Text";
import Widget, { WidgetVariant } from "@galaxy-io/dls/widget/Widget";

import type { Runtime } from "@/gen/functions/v1/functions_pb";
import type { Template } from "@/gen/functions/v1/templates_pb";

import FunctionRuntimeIcon from "@/components/functions/FunctionRuntimeIcon";
import IconTile from "@/components/IconTile";

import {
  CREATE_FUNCTION_MODAL_TEMPLATE_CARD_MIN_HEIGHT,
  CREATE_FUNCTION_MODAL_TEMPLATE_ICON_SIZE,
  CREATE_FUNCTION_MODAL_TEMPLATE_TILE_SIZE,
} from "@/pages/functions/components/create/constants";
import CreateFunctionModalTemplateLockup from "@/pages/functions/components/create/steps/components/CreateFunctionModalTemplateLockup";

interface CreateFunctionModalTemplateOptionProps {
  template: Template;
  runtime: Runtime | undefined;
  isSelected: boolean;
  onSelect: () => void;
}

const CreateFunctionModalTemplateOption: FC<CreateFunctionModalTemplateOptionProps> = ({
  template,
  runtime,
  isSelected,
  onSelect,
}) => {
  const content = (
    <Flex
      alignItems={AlignItems.STRETCH}
      direction={FlexDirection.COLUMN}
      justifyContent={JustifyContent.SPACE_BETWEEN}
      gap={12}
      minHeight={CREATE_FUNCTION_MODAL_TEMPLATE_CARD_MIN_HEIGHT}
    >
      <Flex alignItems={AlignItems.START} justifyContent={JustifyContent.SPACE_BETWEEN} gap={12}>
        {runtime && (
          <IconTile size={CREATE_FUNCTION_MODAL_TEMPLATE_TILE_SIZE}>
            <FunctionRuntimeIcon
              runtime={runtime}
              size={CREATE_FUNCTION_MODAL_TEMPLATE_ICON_SIZE}
            />
          </IconTile>
        )}
        <Flex alignItems={AlignItems.CENTER} gap={8}>
          <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY}>
            via
          </Text>
          <CreateFunctionModalTemplateLockup template={template} />
        </Flex>
      </Flex>
      <Flex alignItems={AlignItems.START} direction={FlexDirection.COLUMN} gap={4} minWidth={0}>
        <Text size={TextSize.BODY_LG} weight={TextWeight.MEDIUM} lineClamp={2}>
          {template.label}
        </Text>
        <Text size={TextSize.BODY_SM} variant={TextVariant.SECONDARY} lineClamp={3}>
          {template.description}
        </Text>
      </Flex>
    </Flex>
  );

  return (
    <Widget
      isInteractive
      isSelected={isSelected}
      variant={isSelected ? WidgetVariant.SECONDARY : WidgetVariant.PRIMARY}
      onClick={onSelect}
      ariaLabel={template.label}
    >
      {content}
    </Widget>
  );
};

export default CreateFunctionModalTemplateOption;
