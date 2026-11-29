import type { Menu } from "@base-ui/react";
import { type ComponentProps, createContext, type ReactNode, type RefObject, use, useRef } from "react";
import { OpenPopup } from "./open-popups.ts";
import { SteadyContent, type SteadyContentProps } from "./steady.tsx";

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

const ScopedContent = ({ open, children }: SteadyContentProps) => {
  const { actionsRef, controlledOpen = true } = use(ScopeContext);
  return (
    <>
      <OpenPopup close={() => actionsRef.current?.close()} />
      <SteadyContent open={open && controlledOpen}>{children}</SteadyContent>
    </>
  );
};

export const renderScopedPopup = (
  { children, ...props }: ComponentProps<"div">,
  { open }: Pick<SteadyContentProps, "open">,
) => (
  <div {...props}>
    <ScopedContent open={open}>{children}</ScopedContent>
  </div>
);
