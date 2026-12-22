import type { FC } from "react";

import Spinner, { SpinnerSize, SpinnerVariant } from "@galaxy-io/dls/feedback/Spinner";
import Box from "@galaxy-io/dls/layout/Box";
import Flex, { AlignItems, JustifyContent } from "@galaxy-io/dls/layout/Flex";
import Grid from "@galaxy-io/dls/layout/Grid";
import Square, { SquareSize } from "@galaxy-io/dls/shapes/Square";
import Text, { TextSize, TextVariant } from "@galaxy-io/dls/text/Text";

import { HostDemand } from "@/gen/functions/v1/host_pb";

import EmptyGraphic from "@/components/EmptyGraphic";
import EmptyGraphicGhostBar from "@/components/EmptyGraphicGhostBar";

import HostsEmptyGraphicCard from "@/pages/hosts/components/empty/HostsEmptyGraphicCard";
import {
  HOSTS_CARD_GAP,
  HOSTS_EMPTY_CARD_COLUMNS,
  HOSTS_EMPTY_CARDS,
  HOSTS_EMPTY_STARTING_CARD_LABEL_WIDTH,
  HOSTS_EMPTY_STARTING_CARD_WIDTH,
  HOSTS_EMPTY_STOPPED_LABEL,
} from "@/pages/hosts/constants";

interface HostsEmptyGraphicProps {
  demand: HostDemand;
}

const HostsEmptyGraphic: FC<HostsEmptyGraphicProps> = ({ demand }) => {
  if (demand === HostDemand.WAITING) {
    return (
      <EmptyGraphic>
        <Flex justifyContent={JustifyContent.CENTER}>
          <Box width={HOSTS_EMPTY_STARTING_CARD_WIDTH}>
            <HostsEmptyGraphicCard
              label={<EmptyGraphicGhostBar $width={HOSTS_EMPTY_STARTING_CARD_LABEL_WIDTH} />}
              status={<Spinner size={SpinnerSize.SMALL} variant={SpinnerVariant.TERTIARY} />}
              isStarting
            />
          </Box>
        </Flex>
      </EmptyGraphic>
    );
  }

  const isIdle = demand === HostDemand.IDLE;

  return (
    <EmptyGraphic>
      <Grid columns={HOSTS_EMPTY_CARD_COLUMNS} gap={HOSTS_CARD_GAP}>
        {HOSTS_EMPTY_CARDS.map((card) => (
          <HostsEmptyGraphicCard
            key={card.name}
            label={
              isIdle ? (
                <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY} lineClamp={1}>
                  {card.name}
                </Text>
              ) : (
                <EmptyGraphicGhostBar $width={card.labelWidth} />
              )
            }
            status={
              isIdle ? (
                <Flex alignItems={AlignItems.CENTER} gap={4}>
                  <Square size={SquareSize.SMALL} />
                  <Text size={TextSize.BODY_SM} variant={TextVariant.TERTIARY}>
                    {HOSTS_EMPTY_STOPPED_LABEL}
                  </Text>
                </Flex>
              ) : (
                <EmptyGraphicGhostBar $width={card.statusWidth} />
              )
            }
          />
        ))}
      </Grid>
    </EmptyGraphic>
  );
};

export default HostsEmptyGraphic;
