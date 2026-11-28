import { ScrollArea } from "@starlight/ui";
import { createContext, type ReactNode, useContext } from "react";
import { createPortal } from "react-dom";

export const SidebarSlot = createContext<HTMLElement | null>(null);

interface Props {
  readonly footer: ReactNode;
  readonly children: ReactNode;
}

export const Sidebar = ({ footer, children }: Props) => {
  const slot = useContext(SidebarSlot);
  return slot
    ? createPortal(
        <>
          <ScrollArea className="flex-1">
            <nav className="flex flex-col gap-4 px-2 pt-0.5 pb-2">{children}</nav>
          </ScrollArea>
          <footer className="flex shrink-0 items-center gap-1 px-2 pb-2">{footer}</footer>
        </>,
        slot,
      )
    : null;
};
