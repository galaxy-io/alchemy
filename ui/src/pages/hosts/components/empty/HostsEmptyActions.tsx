import type { FC } from "react";

import { PlusIcon } from "@phosphor-icons/react";

import Button, { ButtonSize } from "@galaxy-io/dls/buttons/Button";
import Divider from "@galaxy-io/dls/layout/Divider";
import Flex, { AlignItems, FlexDirection } from "@galaxy-io/dls/layout/Flex";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";
import { Orientation } from "@galaxy-io/dls/theme/enums";

import { FUNCTION_CREATE_TITLE } from "@/components/functions/constants";

import { HOSTS_EMPTY_ACTIONS_DIVIDER_HEIGHT } from "@/pages/hosts/constants";

import { ALCHEMY_SANDBOX_CREATE_TITLE } from "@/module/constants";
import { useAlchemyFlowOpen } from "@/module/hooks";
import { Flow } from "@/module/types";

const HostsEmptyActions: FC = () => {
  const openFlow = useAlchemyFlowOpen();

  return (
    <Flex alignItems={AlignItems.CENTER} gap={16}>
      <Button
        label={FUNCTION_CREATE_TITLE}
        icon={PlusIcon}
        size={ButtonSize.LARGE}
        onClick={() => openFlow(Flow.CREATE_FUNCTION)}
      />
      <Flex
        direction={FlexDirection.COLUMN}
        alignItems={AlignItems.CENTER}
        gap={4}
        height={HOSTS_EMPTY_ACTIONS_DIVIDER_HEIGHT}
      >
        <Flex grow={1}>
          <Divider orientation={Orientation.VERTICAL} />
        </Flex>
        <Text size={TextSize.CAPTION} variant={TextVariant.TERTIARY}>
          OR
        </Text>
        <Flex grow={1}>
          <Divider orientation={Orientation.VERTICAL} />
        </Flex>
      </Flex>
      <Button
        label={ALCHEMY_SANDBOX_CREATE_TITLE}
        icon={PlusIcon}
        size={ButtonSize.LARGE}
        onClick={() => openFlow(Flow.CREATE_SANDBOX)}
      />
    </Flex>
  );
};

export default HostsEmptyActions;
