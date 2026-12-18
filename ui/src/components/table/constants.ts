import { css } from "@linaria/core";

import { HAIRLINE_WIDTH } from "@galaxy-io/dls/styles/mixins";
import { t } from "@galaxy-io/dls/theme/tokens/t";

export const TABLE_END_BORDER_CSS = css`
  && thead + tbody > tr[role="row"]:last-child {
    border-bottom: ${HAIRLINE_WIDTH} solid ${t.color.border.primary};
  }
`;
