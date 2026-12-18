import { styled } from "@linaria/react";

const HostsImageSwatch = styled.span`
  display: flex;

  &[data-unused="true"] {
    opacity: 0.5;
  }
`;

export default HostsImageSwatch;
