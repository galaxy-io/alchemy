import { styled } from "@linaria/react";

import { t } from "@galaxy-io/dls/theme/tokens/t";

import { HOSTS_STRIP_HEIGHT } from "@/pages/hosts/constants";
import { HostsUptimeState } from "@/pages/hosts/types";

const HostsCardStripCell = styled.span`
  flex: 1 1 0;
  min-width: 0;
  height: ${HOSTS_STRIP_HEIGHT}px;
  border-radius: ${t.radius.sm};
  background: ${t.color.border.secondary};

  &[data-state="${HostsUptimeState.UP}"] {
    background: ${t.color.mark.success};
  }

  &[data-state="${HostsUptimeState.RESTARTED}"] {
    background: ${t.color.mark.warning};
  }
`;

export default HostsCardStripCell;
