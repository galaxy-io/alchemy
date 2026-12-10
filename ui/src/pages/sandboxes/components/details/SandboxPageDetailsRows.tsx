import { styled } from "@linaria/react";

import { t } from "@galaxy-io/dls/theme/tokens/t";

const SandboxPageDetailsRows = styled.div`
  & dt,
  & dd {
    display: flex;
    align-items: center;
    min-height: ${t.size.control.xSmall};
  }
`;

export default SandboxPageDetailsRows;
