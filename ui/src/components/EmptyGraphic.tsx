import type { FC, PropsWithChildren } from "react";

import { styled } from "@linaria/react";

import { EMPTY_GRAPHIC_HEIGHT, EMPTY_GRAPHIC_WIDTH } from "@/components/constants";

const EmptyGraphicFrame = styled.div`
  width: ${EMPTY_GRAPHIC_WIDTH}px;
  max-width: 100%;
  height: ${EMPTY_GRAPHIC_HEIGHT}px;

  overflow: hidden;

  mask-image: linear-gradient(180deg, black 55%, transparent 110%);
  -webkit-mask-image: linear-gradient(180deg, black 55%, transparent 110%);
`;

const EmptyGraphic: FC<PropsWithChildren> = ({ children }) => (
  <EmptyGraphicFrame aria-hidden>{children}</EmptyGraphicFrame>
);

export default EmptyGraphic;
