import { createContext, type FC, type PropsWithChildren, useContext } from "react";

const MainLayoutSidebarContext = createContext(false);
MainLayoutSidebarContext.displayName = "MainLayoutSidebarContext";

export const useIsMainLayoutSidebarCollapsed = () => useContext(MainLayoutSidebarContext);

interface MainLayoutSidebarProviderProps {
  isCollapsed: boolean;
}

const MainLayoutSidebarProvider: FC<PropsWithChildren<MainLayoutSidebarProviderProps>> = ({
  isCollapsed,
  children,
}) => (
  <MainLayoutSidebarContext.Provider value={isCollapsed}>
    {children}
  </MainLayoutSidebarContext.Provider>
);

export default MainLayoutSidebarProvider;
