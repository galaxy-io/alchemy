import { styled } from "@linaria/react";

import { t } from "@galaxy-io/dls/theme/tokens/t";

import { HostImageKind } from "@/gen/functions/v1/host_pb";

import { HOSTS_STRIP_HEIGHT } from "@/pages/hosts/constants";

const HostsCardCacheSegment = styled.span`
  flex: var(--gx-hosts-cache-segment-size, 1) 1 0;
  min-width: 0;
  height: ${HOSTS_STRIP_HEIGHT}px;
  border-radius: ${t.radius.sm};
  background: ${t.color.border.secondary};

  &[data-kind="${HostImageKind.FUNCTION}"] {
    background: ${t.color.mark.sky};
  }

  &[data-kind="${HostImageKind.SANDBOX}"] {
    background: ${t.color.mark.fuchsia};
  }

  &[data-unused="true"] {
    opacity: 0.5;
  }
`;

export default HostsCardCacheSegment;
