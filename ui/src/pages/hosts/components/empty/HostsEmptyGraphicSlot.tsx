import { styled } from "@linaria/react";

import { REDUCED_MOTION } from "@galaxy-io/dls/styles/mixins";

import HostsCardSlot from "@/pages/hosts/components/card/HostsCardSlot";
import { HOSTS_EMPTY_PULSE_DURATION_MS, HOSTS_EMPTY_PULSE_STEP_MS } from "@/pages/hosts/constants";

const HostsEmptyGraphicSlot = styled(HostsCardSlot)<{ $index: number }>`
  &[data-pulsing="true"] {
    animation: hosts-empty-slot-pulse ${HOSTS_EMPTY_PULSE_DURATION_MS}ms ease-in-out infinite;
    animation-delay: ${({ $index }) => `${$index * HOSTS_EMPTY_PULSE_STEP_MS}ms`};
  }

  @keyframes hosts-empty-slot-pulse {
    0%,
    100% {
      opacity: 0.25;
    }
    50% {
      opacity: 1;
    }
  }

  ${REDUCED_MOTION}
`;

export default HostsEmptyGraphicSlot;
