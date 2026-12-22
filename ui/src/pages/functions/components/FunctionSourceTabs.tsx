import type { FC } from "react";

import Tabs, { type TabItem, TabsSize, TabsVariant } from "@galaxy-io/dls/navigation/Tabs";

import FunctionSourceFileIcon from "@/pages/functions/components/FunctionSourceFileIcon";
import type { FunctionSourceFile } from "@/pages/functions/types";

import { useListRuntimesQuery } from "@/api/queries/runtimes";

interface FunctionSourceTabsProps {
  files: FunctionSourceFile[];
  value: FunctionSourceFile["path"];
  onChange: (path: FunctionSourceFile["path"]) => void;
}

const FunctionSourceTabs: FC<FunctionSourceTabsProps> = ({ files, value, onChange }) => {
  const { data } = useListRuntimesQuery();
  const items: TabItem[] = files.map(({ path }) => ({
    id: path,
    label: path,
    leading: <FunctionSourceFileIcon path={path} runtimes={data?.runtimes ?? []} />,
  }));

  return (
    <Tabs
      ariaLabel="Files"
      items={items}
      value={value}
      onChange={onChange}
      variant={TabsVariant.PILL}
      size={TabsSize.SMALL}
    />
  );
};

export default FunctionSourceTabs;
