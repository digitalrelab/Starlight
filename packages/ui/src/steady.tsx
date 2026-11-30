import { type ComponentProps, createContext, type ReactNode, use } from "react";
import { useHeld } from "./use-held.ts";

const PopupOpen = createContext(true);

export const useSteady = <Value,>(value: Value): Value => useHeld(value, !use(PopupOpen));

interface ScopeProps {
  readonly open: boolean;
  readonly children: ReactNode;
}

const Scope = ({ open, children }: ScopeProps) => (
  <PopupOpen value={use(PopupOpen) && open}>{children}</PopupOpen>
);

const Content = ({ children }: Pick<ScopeProps, "children">) => useSteady(children);

export const SteadyContent = ({ open, children }: ScopeProps) => (
  <Scope open={open}>
    <Content>{children}</Content>
  </Scope>
);

const Positioner = ({ style, children, ...props }: ComponentProps<"div">) => (
  <div {...props} style={{ ...useSteady(style), pointerEvents: style?.pointerEvents }}>
    {useSteady(children)}
  </div>
);

export interface SteadyPositionerProps extends ComponentProps<"div"> {
  readonly open: boolean;
}

export const SteadyPositioner = ({ open, ...props }: SteadyPositionerProps) => (
  <Scope open={open}>
    <Positioner {...props} />
  </Scope>
);
