import type { FC, ReactNode } from "react";

import { css } from "@linaria/core";

import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import { HAIRLINE_WIDTH } from "@galaxy-io/dls/styles/mixins";

import { useScrollTakeover } from "@/components/scroll/hooks/useScrollTakeover";
import ScrollFill from "@/components/scroll/ScrollFill";

const SCROLL_TAKEOVER_CSS = css`
  flex: 1 0 auto;

  &:not(:has(tbody > tr:only-child > td[colspan])) {
    flex: none;
    height: calc(100cqh + ${HAIRLINE_WIDTH});
  }
`;

interface ScrollTakeoverProps {
  lead: ReactNode;
  children: ReactNode;
}

const ScrollTakeover: FC<ScrollTakeoverProps> = ({ lead, children }) => {
  const { scrollRef, takeoverRef } = useScrollTakeover();

  return (
    <ScrollFill ref={scrollRef} lead={lead}>
      <Flex
        ref={takeoverRef}
        className={SCROLL_TAKEOVER_CSS}
        direction={FlexDirection.COLUMN}
        fillWidth
      >
        {children}
      </Flex>
    </ScrollFill>
  );
};

export default ScrollTakeover;
