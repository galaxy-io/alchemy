import type { FC } from "react";

import Flex, { AlignItems, FlexDirection, JustifyContent } from "@galaxy-io/dls/layout/Flex";
import Square from "@galaxy-io/dls/shapes/Square";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";
import { FontFamily } from "@galaxy-io/dls/theme/enums";

import type { Host } from "@/gen/functions/v1/host_pb";

import HostsCardSlot from "@/pages/hosts/components/card/HostsCardSlot";
import { HOSTS_SLOT_KIND_TO_COLOR_MAP, HOSTS_SLOT_KINDS } from "@/pages/hosts/constants";
import { HostsSlotKind } from "@/pages/hosts/types";
import { formatHostsSlotCount, getHostsSlotCounts } from "@/pages/hosts/utils";

interface HostsSlotMapProps {
  host: Host;
}

const HostsSlotMap: FC<HostsSlotMapProps> = ({ host }) => {
  const counts = getHostsSlotCounts(host);
  const functionSlots = counts[HostsSlotKind.FUNCTION];
  const slots = Array.from({ length: host.slots }, (_, index) => index);

  const getKind = (index: number) => {
    if (index < functionSlots) return HostsSlotKind.FUNCTION;
    if (index < host.slotsInUse) return HostsSlotKind.SANDBOX;
    return undefined;
  };

  return (
    <Flex direction={FlexDirection.COLUMN} gap={8}>
      <Flex justifyContent={JustifyContent.SPACE_BETWEEN} alignItems={AlignItems.CENTER}>
        <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY}>
          Slots
        </Text>
        <Text size={TextSize.BODY_MD} family={FontFamily.MONO} isTabular>
          {`${host.slotsInUse} / ${host.slots}`}
        </Text>
      </Flex>
      <Flex gap={4} aria-label={`${host.slotsInUse} of ${host.slots} slots busy`}>
        {slots.map((index) => (
          <HostsCardSlot key={index} data-kind={getKind(index)} />
        ))}
      </Flex>
      <Flex gap={12}>
        {HOSTS_SLOT_KINDS.map((kind) => (
          <Flex key={kind} alignItems={AlignItems.CENTER} gap={4}>
            <Square color={HOSTS_SLOT_KIND_TO_COLOR_MAP[kind]} />
            <Text size={TextSize.BODY_SM} variant={TextVariant.SECONDARY}>
              {formatHostsSlotCount(kind, counts[kind])}
            </Text>
          </Flex>
        ))}
      </Flex>
    </Flex>
  );
};

export default HostsSlotMap;
