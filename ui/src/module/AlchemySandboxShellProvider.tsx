import { createContext, type FC, type PropsWithChildren, useContext } from "react";

import type { GetSandboxShellUrl } from "@/module/types";

const AlchemySandboxShellContext = createContext<GetSandboxShellUrl | null>(null);
AlchemySandboxShellContext.displayName = "AlchemySandboxShellContext";

export const useAlchemySandboxShellUrl = () => {
  const getSandboxShellUrl = useContext(AlchemySandboxShellContext);
  if (!getSandboxShellUrl) {
    throw new Error("useAlchemySandboxShellUrl must be used within AlchemySandboxShellProvider");
  }
  return getSandboxShellUrl;
};

interface AlchemySandboxShellProviderProps {
  getSandboxShellUrl: GetSandboxShellUrl;
}

const AlchemySandboxShellProvider: FC<PropsWithChildren<AlchemySandboxShellProviderProps>> = ({
  getSandboxShellUrl,
  children,
}) => (
  <AlchemySandboxShellContext.Provider value={getSandboxShellUrl}>
    {children}
  </AlchemySandboxShellContext.Provider>
);

export default AlchemySandboxShellProvider;
