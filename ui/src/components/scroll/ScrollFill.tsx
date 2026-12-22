import { forwardRef, type ReactNode } from "react";

import { css } from "@linaria/core";
import { styled } from "@linaria/react";

import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";
import ScrollArea from "@galaxy-io/dls/layout/ScrollArea";

const SCROLL_FILL_CSS = css`
  container-type: size;
`;

const ScrollFillGrid = styled.div`
  min-height: 100cqh;

  display: grid;
  grid-template-rows: auto 1fr;
  grid-template-columns: minmax(0, 1fr);
`;

interface ScrollFillProps {
  lead: ReactNode;
  children: ReactNode;
}

const ScrollFill = forwardRef<HTMLDivElement, ScrollFillProps>(({ lead, children }, ref) => (
  <ScrollArea ref={ref} className={SCROLL_FILL_CSS}>
    <ScrollFillGrid>
      <div>{lead}</div>
      <Flex direction={FlexDirection.COLUMN} minWidth={0}>
        {children}
      </Flex>
    </ScrollFillGrid>
  </ScrollArea>
));

ScrollFill.displayName = "ScrollFill";

export default ScrollFill;
