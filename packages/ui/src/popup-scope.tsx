import type { Menu } from "@base-ui/react";
import { type ComponentProps, createContext, type ReactNode, type RefObject, use, useRef } from "react";
import { OpenPopup } from "./open-popups.ts";
import { closingGuard } from "./press-key.ts";
import { SteadyPositioner, type SteadyPositionerProps } from "./steady.tsx";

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

const ScopedPositioner = ({ open, ...props }: SteadyPositionerProps) => {
  const { actionsRef, controlledOpen = true } = use(ScopeContext);
  return (
    <>
      <OpenPopup close={() => actionsRef.current?.close()} />
      <SteadyPositioner {...props} open={open && controlledOpen} />
    </>
  );
};

export const renderScopedPositioner = (
  props: ComponentProps<"div">,
  { open }: Pick<SteadyPositionerProps, "open">,
) => <ScopedPositioner {...props} open={open} />;

export const renderGuardedPopup = (props: ComponentProps<"div">, { open }: { readonly open: boolean }) => (
  <div {...props} {...closingGuard(open)} />
);
