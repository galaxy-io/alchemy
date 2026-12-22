import type { FC } from "react";

import Divider from "@galaxy-io/dls/layout/Divider";
import Flex, { FlexDirection } from "@galaxy-io/dls/layout/Flex";

import {
  useCreateFunctionModalActions,
  useCreateFunctionModalState,
} from "@/pages/functions/components/create/CreateFunctionModalProvider";
import FunctionSourceEditor from "@/pages/functions/components/FunctionSourceEditor";
import FunctionSourceTabs from "@/pages/functions/components/FunctionSourceTabs";

const CreateFunctionModalCode: FC = () => {
  const { sourceFiles, sourceFile } = useCreateFunctionModalState();
  const { setSourceFile, setSourceFileContent } = useCreateFunctionModalActions();
  const file = sourceFiles.find((candidate) => candidate.path === sourceFile) ?? sourceFiles[0];

  if (!file) return null;

  return (
    <Flex direction={FlexDirection.COLUMN} grow={1} minHeight={0}>
      <Flex padding={[8, 12]} shrink={0}>
        <FunctionSourceTabs files={sourceFiles} value={file.path} onChange={setSourceFile} />
      </Flex>
      <Divider />
      <FunctionSourceEditor
        file={file}
        onChange={(content) => setSourceFileContent({ path: file.path, content })}
      />
    </Flex>
  );
};

export default CreateFunctionModalCode;
