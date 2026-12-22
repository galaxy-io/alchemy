import { styled } from "@linaria/react";

import { t } from "@galaxy-io/dls/theme/tokens/t";

import { EMPTY_GRAPHIC_GHOST_BAR_HEIGHT } from "@/components/constants";

const EmptyGraphicGhostBar = styled.div<{ $width: number }>`
  width: ${({ $width }) => $width}px;
  max-width: 100%;
  height: ${EMPTY_GRAPHIC_GHOST_BAR_HEIGHT}px;

  background-color: ${t.color.background.secondary};

  border-radius: ${t.radius.sm};
`;

export default EmptyGraphicGhostBar;
