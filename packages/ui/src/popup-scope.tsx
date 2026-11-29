import type { Menu } from "@base-ui/react";
import { type ComponentProps, createContext, type ReactNode, type RefObject, use, useRef } from "react";
import { OpenPopup } from "./open-popups.ts";
import { SteadyScope, useSteady } from "./steady.tsx";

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

const SteadyPositioner = ({ style, children, ...props }: ComponentProps<"div">) => (
  <div {...props} style={{ ...useSteady(style), pointerEvents: style?.pointerEvents }}>
    {useSteady(children)}
  </div>
);

interface PositionerState {
  readonly open: boolean;
}

const ScopedPositioner = ({ open, ...props }: ComponentProps<"div"> & PositionerState) => {
  const { actionsRef, controlledOpen = true } = use(ScopeContext);
  return (
    <SteadyScope open={open && controlledOpen}>
      <OpenPopup close={() => actionsRef.current?.close()} />
      <SteadyPositioner {...props} />
    </SteadyScope>
  );
};

export const renderScopedPositioner = (props: ComponentProps<"div">, { open }: PositionerState) => (
  <ScopedPositioner {...props} open={open} />
);
