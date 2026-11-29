import type { Menu } from "@base-ui/react";
import { type ComponentProps, createContext, type ReactNode, type RefObject, use, useRef } from "react";
import { OpenPopup } from "./open-popups.ts";
import { SteadyContent } from "./steady.tsx";

type ActionsRef = RefObject<Menu.Root.Actions | null>;

interface Scope {
  readonly actionsRef: ActionsRef;
  readonly controlledOpen: boolean | undefined;
}

const ScopeContext = createContext<Scope>({ actionsRef: { current: null }, controlledOpen: undefined });

interface PopupScopeProps {
  readonly open?: boolean | undefined;
  readonly children: (actionsRef: ActionsRef) => ReactNode;
}

export const PopupScope = ({ open, children }: PopupScopeProps) => {
  const actionsRef = useRef<Menu.Root.Actions>(null);
  return <ScopeContext value={{ actionsRef, controlledOpen: open }}>{children(actionsRef)}</ScopeContext>;
};

export const ScopedPopup = () => {
  const { actionsRef } = use(ScopeContext);
  return <OpenPopup close={() => actionsRef.current?.close()} />;
};

interface PopupState {
  readonly open: boolean;
}

const ScopedContent = ({ open, children }: PopupState & { readonly children: ReactNode }) => {
  const { controlledOpen = true } = use(ScopeContext);
  return <SteadyContent open={open && controlledOpen}>{children}</SteadyContent>;
};

export const renderScopedPopup = ({ children, ...props }: ComponentProps<"div">, { open }: PopupState) => (
  <div {...props}>
    <ScopedContent open={open}>{children}</ScopedContent>
  </div>
);
