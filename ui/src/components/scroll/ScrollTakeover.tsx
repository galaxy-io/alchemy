import type { FC, ReactNode } from "react";

import { css } from "@linaria/core";

import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import ScrollArea from "@galaxy-io/dls/layout/ScrollArea";
import { HAIRLINE_WIDTH } from "@galaxy-io/dls/styles/mixins";

import { useScrollTakeover } from "@/components/scroll/hooks/useScrollTakeover";

const SCROLL_TAKEOVER_CSS = css`
  container-type: size;
`;

const SCROLL_TAKEOVER_HEIGHT = `calc(100cqh + ${HAIRLINE_WIDTH})`;

interface ScrollTakeoverProps {
  lead: ReactNode;
  children: ReactNode;
}

const ScrollTakeover: FC<ScrollTakeoverProps> = ({ lead, children }) => {
  const { scrollRef, takeoverRef } = useScrollTakeover();

  return (
    <ScrollArea ref={scrollRef} className={SCROLL_TAKEOVER_CSS}>
      {lead}
      <Flex
        ref={takeoverRef}
        direction={FlexDirection.COLUMN}
        height={SCROLL_TAKEOVER_HEIGHT}
        fillWidth
      >
        {children}
      </Flex>
    </ScrollArea>
  );
};

export default ScrollTakeover;
