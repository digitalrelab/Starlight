import type { Menu } from "@base-ui/react";
import {
  createContext,
  type ReactNode,
  type RefObject,
  use,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from "react";

const openPopups = new Set<() => void>();

export const closePopups = () => {
  for (const close of openPopups) close();
};

export const OpenPopup = ({ close }: { readonly close: () => void }) => {
  const onClose = useEffectEvent(close);
  useLayoutEffect(() => {
    const entry = () => onClose();
    openPopups.add(entry);
    return () => {
      openPopups.delete(entry);
    };
  }, []);
  return null;
};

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
