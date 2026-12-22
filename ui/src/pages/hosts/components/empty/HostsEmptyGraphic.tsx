import type { FC } from "react";

import { match } from "ts-pattern";

import Spinner, { SpinnerSize, SpinnerVariant } from "@galaxy-io/dls/feedback/Spinner";
import Box from "@galaxy-io/dls/layout/Box";
import Flex, { AlignItems, JustifyContent } from "@galaxy-io/dls/layout/Flex";
import Grid from "@galaxy-io/dls/layout/Grid";
import Square, { SquareSize } from "@galaxy-io/dls/shapes/Square";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";

import type { HostDemand } from "@/gen/functions/v1/host_pb";

import EmptyGraphic from "@/components/EmptyGraphic";
import EmptyGraphicGhostBar from "@/components/EmptyGraphicGhostBar";

import HostsEmptyGraphicCard from "@/pages/hosts/components/empty/HostsEmptyGraphicCard";
import {
  HOSTS_CARD_GAP,
  HOSTS_DEMAND_TO_EMPTY_GRAPHIC_STATE_MAP,
  HOSTS_EMPTY_CARD_COLUMNS,
  HOSTS_EMPTY_CARDS,
  HOSTS_EMPTY_STARTING_CARD_LABEL_WIDTH,
  HOSTS_EMPTY_STARTING_CARD_WIDTH,
  HOSTS_EMPTY_STOPPED_LABEL,
} from "@/pages/hosts/constants";
import { HostsEmptyGraphicState } from "@/pages/hosts/types";

interface HostsEmptyGraphicProps {
  demand: HostDemand;
}

const HostsEmptyGraphic: FC<HostsEmptyGraphicProps> = ({ demand }) => (
  <EmptyGraphic>
    {match(HOSTS_DEMAND_TO_EMPTY_GRAPHIC_STATE_MAP[demand])
      .with(HostsEmptyGraphicState.BLANK, () => (
        <Grid columns={HOSTS_EMPTY_CARD_COLUMNS} gap={HOSTS_CARD_GAP}>
          {HOSTS_EMPTY_CARDS.map((card) => (
            <HostsEmptyGraphicCard
              key={card.name}
              label={<EmptyGraphicGhostBar $width={card.labelWidth} />}
              status={<EmptyGraphicGhostBar $width={card.statusWidth} />}
            />
          ))}
        </Grid>
      ))
      .with(HostsEmptyGraphicState.STOPPED, () => (
        <Grid columns={HOSTS_EMPTY_CARD_COLUMNS} gap={HOSTS_CARD_GAP}>
          {HOSTS_EMPTY_CARDS.map((card) => (
            <HostsEmptyGraphicCard
              key={card.name}
              label={
                <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY} lineClamp={1}>
                  {card.name}
                </Text>
              }
              status={
                <Flex alignItems={AlignItems.CENTER} gap={4}>
                  <Square size={SquareSize.SMALL} />
                  <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY}>
                    {HOSTS_EMPTY_STOPPED_LABEL}
                  </Text>
                </Flex>
              }
            />
          ))}
        </Grid>
      ))
      .with(HostsEmptyGraphicState.STARTING, () => (
        <Flex justifyContent={JustifyContent.CENTER}>
          <Box width={HOSTS_EMPTY_STARTING_CARD_WIDTH}>
            <HostsEmptyGraphicCard
              label={<EmptyGraphicGhostBar $width={HOSTS_EMPTY_STARTING_CARD_LABEL_WIDTH} />}
              status={<Spinner size={SpinnerSize.SMALL} variant={SpinnerVariant.TERTIARY} />}
              isStarting
            />
          </Box>
        </Flex>
      ))
      .exhaustive()}
  </EmptyGraphic>
);

export default HostsEmptyGraphic;
