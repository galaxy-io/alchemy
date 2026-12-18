import { createContext, type FC, type PropsWithChildren, useContext } from "react";

import type { GetSocketUrl } from "@/module/types";

const AlchemySocketContext = createContext<GetSocketUrl | null>(null);
AlchemySocketContext.displayName = "AlchemySocketContext";

export const useAlchemySocketUrl = () => {
  const getSocketUrl = useContext(AlchemySocketContext);
  if (!getSocketUrl) {
    throw new Error("useAlchemySocketUrl must be used within AlchemySocketProvider");
  }
  return getSocketUrl;
};

interface AlchemySocketProviderProps {
  getSocketUrl: GetSocketUrl;
}

const AlchemySocketProvider: FC<PropsWithChildren<AlchemySocketProviderProps>> = ({
  getSocketUrl,
  children,
}) => (
  <AlchemySocketContext.Provider value={getSocketUrl}>{children}</AlchemySocketContext.Provider>
);

export default AlchemySocketProvider;
