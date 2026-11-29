import { createContext, type ReactNode, use, useState } from "react";

const PopupOpen = createContext(true);

export const useSteady = <Value,>(value: Value): Value => {
  const open = use(PopupOpen);
  const [steady, setSteady] = useState(() => value);
  if (open && !Object.is(value, steady)) setSteady(() => value);
  return open ? value : steady;
};

const Steady = ({ children }: { readonly children: ReactNode }) => useSteady(children);

export interface SteadyContentProps {
  readonly open: boolean;
  readonly children: ReactNode;
}

export const SteadyContent = ({ open, children }: SteadyContentProps) => (
  <PopupOpen value={use(PopupOpen) && open}>
    <Steady>{children}</Steady>
  </PopupOpen>
);
