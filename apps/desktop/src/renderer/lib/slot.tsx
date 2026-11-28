import { createContext, type ReactNode, useContext } from "react";
import { createPortal } from "react-dom";

export const defineSlot = () => {
  const Target = createContext<HTMLElement | null>(null);
  const Fill = ({ children }: { readonly children: ReactNode }) => {
    const target = useContext(Target);
    return target && createPortal(children, target);
  };
  return { Target, Fill };
};
