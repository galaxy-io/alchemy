import type { FC } from "react";

import Flex, { AlignItems } from "@galaxy-io/dls/layout/Flex";
import Square from "@galaxy-io/dls/shapes/Square";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";

import type { Event } from "@/gen/functions/v1/events_pb";

import { ALCHEMY_NAV_GROUP_TO_COLOR_MAP } from "@/module/nav";
import { AlchemyNavGroup } from "@/module/types";

interface EventWorkloadProps {
  event: Event;
  emptyLabel: string;
}

const EventWorkload: FC<EventWorkloadProps> = ({ event, emptyLabel }) => {
  if (!event.functionId && !event.sandboxId) {
    return (
      <Text size={TextSize.BODY_MD} variant={TextVariant.TERTIARY}>
        {emptyLabel}
      </Text>
    );
  }

  const group = event.sandboxId ? AlchemyNavGroup.SANDBOXES : AlchemyNavGroup.FUNCTIONS;

  return (
    <Flex alignItems={AlignItems.CENTER} gap={8} minWidth={0}>
      <Square color={ALCHEMY_NAV_GROUP_TO_COLOR_MAP[group]} />
      <Text size={TextSize.BODY_MD} lineClamp={1} shouldTooltipOnOverflow>
        {event.workload}
      </Text>
    </Flex>
  );
};

export default EventWorkload;
