import type { FC, PropsWithChildren } from "react";

import { styled } from "@linaria/react";

const ScrollTakeoverEmptyMarker = styled.div`
  display: contents;
`;

const ScrollTakeoverEmpty: FC<PropsWithChildren> = ({ children }) => (
  <ScrollTakeoverEmptyMarker data-scroll-takeover-empty>{children}</ScrollTakeoverEmptyMarker>
);

export default ScrollTakeoverEmpty;
