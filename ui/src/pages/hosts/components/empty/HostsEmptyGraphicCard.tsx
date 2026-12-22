import type { FC, ReactNode } from "react";

import { CpuIcon } from "@phosphor-icons/react";

import Icon, { IconVariant } from "@galaxy-io/dls/icons/Icon";
import Box, { BoxVariant } from "@galaxy-io/dls/layout/Box";
import Divider from "@galaxy-io/dls/layout/Divider";
import Flex, { AlignItems, FlexDirection, JustifyContent } from "@galaxy-io/dls/layout/Flex";
import Grid from "@galaxy-io/dls/layout/Grid";
import { Radius } from "@galaxy-io/dls/theme/enums";

import EmptyGraphicGhostBar from "@/components/EmptyGraphicGhostBar";

import HostsEmptyGraphicSlot from "@/pages/hosts/components/empty/HostsEmptyGraphicSlot";
import {
  HOSTS_CARD_FOOTER_COLUMNS,
  HOSTS_EMPTY_CARD_HEADER_HEIGHT,
  HOSTS_EMPTY_CARD_ROWS,
  HOSTS_EMPTY_CARD_SLOTS,
  HOSTS_EMPTY_PULSING_SLOTS,
} from "@/pages/hosts/constants";
import { HostsSlotKind } from "@/pages/hosts/types";

interface HostsEmptyGraphicCardProps {
  label: ReactNode;
  status: ReactNode;
  isStarting?: boolean;
}

const HostsEmptyGraphicCard: FC<HostsEmptyGraphicCardProps> = ({
  label,
  status,
  isStarting = false,
}) => (
  <Box variant={BoxVariant.PRIMARY} hasBorder radius={Radius.LG} fillWidth overflow="hidden">
    <Flex
      alignItems={AlignItems.CENTER}
      justifyContent={JustifyContent.SPACE_BETWEEN}
      gap={8}
      height={HOSTS_EMPTY_CARD_HEADER_HEIGHT}
      padding={[0, 12]}
    >
      <Flex alignItems={AlignItems.CENTER} gap={8} minWidth={0}>
        <Icon component={CpuIcon} variant={IconVariant.TERTIARY} />
        {label}
      </Flex>
      {status}
    </Flex>
    <Divider />
    <Flex direction={FlexDirection.COLUMN} gap={12} padding={12}>
      <Flex gap={4}>
        {HOSTS_EMPTY_CARD_SLOTS.map((slot) => {
          const isPulsing = isStarting && slot < HOSTS_EMPTY_PULSING_SLOTS;

          return (
            <HostsEmptyGraphicSlot
              key={slot}
              $index={slot}
              data-kind={isPulsing ? HostsSlotKind.FUNCTION : undefined}
              data-pulsing={isPulsing}
            />
          );
        })}
      </Flex>
      {HOSTS_EMPTY_CARD_ROWS.map((row) => (
        <Flex key={row.id} direction={FlexDirection.COLUMN} gap={8}>
          <Flex justifyContent={JustifyContent.SPACE_BETWEEN}>
            <EmptyGraphicGhostBar $width={row.labelWidth} />
            <EmptyGraphicGhostBar $width={row.valueWidth} />
          </Flex>
          <Divider />
        </Flex>
      ))}
    </Flex>
    <Divider />
    <Grid columns={HOSTS_CARD_FOOTER_COLUMNS} gap={16} padding={12}>
      {HOSTS_EMPTY_CARD_ROWS.map((row) => (
        <Flex key={row.id} direction={FlexDirection.COLUMN} gap={8} minWidth={0}>
          <EmptyGraphicGhostBar $width={row.labelWidth} />
          <EmptyGraphicGhostBar $width={row.valueWidth} />
        </Flex>
      ))}
    </Grid>
  </Box>
);

export default HostsEmptyGraphicCard;
