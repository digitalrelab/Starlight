import { createContext, type ReactNode, use, useState } from "react";

const PopupOpen = createContext(true);

export const useSteady = <Value,>(value: Value): Value => {
  const open = use(PopupOpen);
  const [steady, setSteady] = useState(() => value);
  if (open && !Object.is(value, steady)) setSteady(() => value);
  return open ? value : steady;
};

const Steady = ({ children }: { readonly children: ReactNode }) => useSteady(children);

interface ScopeProps {
  readonly open: boolean;
  readonly children: ReactNode;
}

export const SteadyScope = ({ open, children }: ScopeProps) => (
  <PopupOpen value={use(PopupOpen) && open}>{children}</PopupOpen>
);

export const SteadyContent = ({ open, children }: ScopeProps) => (
  <SteadyScope open={open}>
    <Steady>{children}</Steady>
  </SteadyScope>
);
