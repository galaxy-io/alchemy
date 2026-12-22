import type { FC } from "react";

import CodeEditor from "@galaxy-io/dls/editor/CodeEditor";

import FunctionCodeEditorFrame from "@/pages/functions/components/FunctionCodeEditorFrame";
import type { FunctionSourceFile } from "@/pages/functions/types";
import { getFunctionSourceExtensions, getFunctionSourceLanguage } from "@/pages/functions/utils";

interface FunctionSourceEditorProps {
  file: FunctionSourceFile;
  onChange: (content: FunctionSourceFile["content"]) => void;
}

const FunctionSourceEditor: FC<FunctionSourceEditorProps> = ({ file, onChange }) => (
  <FunctionCodeEditorFrame>
    <CodeEditor
      key={file.path}
      ariaLabel={file.path}
      language={getFunctionSourceLanguage(file.path)}
      extensions={getFunctionSourceExtensions(file.path)}
      value={file.content}
      onChange={onChange}
      isGhost
      hasLineNumbers
    />
  </FunctionCodeEditorFrame>
);

export default FunctionSourceEditor;
