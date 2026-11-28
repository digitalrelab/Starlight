import type { Menu } from "@base-ui/react";
import { createContext, type ReactNode, type RefObject, use, useRef } from "react";
import { OpenPopup } from "./open-popups.ts";

type ActionsRef = RefObject<Menu.Root.Actions | null>;

const ScopeActions = createContext<ActionsRef>({ current: null });

export const PopupScope = ({ children }: { readonly children: (actionsRef: ActionsRef) => ReactNode }) => {
  const actionsRef = useRef<Menu.Root.Actions>(null);
  return <ScopeActions value={actionsRef}>{children(actionsRef)}</ScopeActions>;
};

export const ScopedPopup = () => {
  const actionsRef = use(ScopeActions);
  return <OpenPopup close={() => actionsRef.current?.close()} />;
};
