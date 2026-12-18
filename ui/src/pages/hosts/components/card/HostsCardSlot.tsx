import { styled } from "@linaria/react";

import { HAIRLINE_BORDER } from "@galaxy-io/dls/styles/mixins";
import { t } from "@galaxy-io/dls/theme/tokens/t";

import { HOSTS_SLOT_HEIGHT } from "@/pages/hosts/constants";
import { HostsSlotKind } from "@/pages/hosts/types";

const HostsCardSlot = styled.span`
  ${HAIRLINE_BORDER}
  flex: 1 1 0;
  min-width: 0;
  height: ${HOSTS_SLOT_HEIGHT}px;
  border-radius: ${t.radius.sm};
  background: ${t.color.background.secondary};

  &[data-kind="${HostsSlotKind.FUNCTION}"] {
    border-color: ${t.color.mark.sky};
    background: ${t.color.mark.sky};
  }

  &[data-kind="${HostsSlotKind.SANDBOX}"] {
    border-color: ${t.color.mark.fuchsia};
    background: ${t.color.mark.fuchsia};
  }
`;

export default HostsCardSlot;
