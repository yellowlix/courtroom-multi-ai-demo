import { createContext, useContext, type ReactNode } from "react";

export type TopBarActionsContextValue = {
  actions: ReactNode;
  setActions: (node: ReactNode) => void;
};

export const TopBarActionsContext = createContext<TopBarActionsContextValue | null>(null);

export function useTopBarActions() {
  const ctx = useContext(TopBarActionsContext);
  if (!ctx) {
    throw new Error("useTopBarActions must be used under TopBarActionsProvider");
  }
  return ctx;
}
