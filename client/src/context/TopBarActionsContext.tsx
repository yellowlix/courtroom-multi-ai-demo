import { useCallback, useMemo, useState, type ReactNode } from "react";
import { TopBarActionsContext, useTopBarActions } from "./topBarActions";

export { useTopBarActions };

export function TopBarActionsProvider({ children }: { children: ReactNode }) {
  const [actions, setActionsState] = useState<ReactNode>(null);
  const setActions = useCallback((node: ReactNode) => {
    setActionsState(node);
  }, []);
  const value = useMemo(() => ({ actions, setActions }), [actions, setActions]);
  return <TopBarActionsContext.Provider value={value}>{children}</TopBarActionsContext.Provider>;
}
