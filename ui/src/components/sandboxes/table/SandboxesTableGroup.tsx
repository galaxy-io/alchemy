import type { FC, ReactNode } from "react";

import { styled } from "@linaria/react";

import { t } from "@galaxy-io/dls/theme/tokens/t";

import { SANDBOXES_TABLE_GROUP_HEADER_HEIGHT } from "@/components/sandboxes/table/constants";

const SandboxesTableGroupRoot = styled.section`
  position: relative;
  width: 100%;

  &[data-has-columns="true"] > :first-child {
    position: absolute;
    z-index: 1;
    inset: calc(${t.size.control.medium} + ${t.space[8]}) 0 auto;
  }

  &[data-has-columns="true"] thead + tbody {
    padding-top: calc(${SANDBOXES_TABLE_GROUP_HEADER_HEIGHT} * 1px);
  }
`;

interface SandboxesTableGroupProps {
  header: ReactNode;
  hasColumns: boolean;
  children: ReactNode;
}

const SandboxesTableGroup: FC<SandboxesTableGroupProps> = ({ header, hasColumns, children }) => (
  <SandboxesTableGroupRoot data-has-columns={hasColumns}>
    {header}
    {children}
  </SandboxesTableGroupRoot>
);

export default SandboxesTableGroup;
