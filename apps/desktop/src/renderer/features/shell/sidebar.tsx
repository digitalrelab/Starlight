import { ScrollArea } from "@starlight/ui";
import { type ReactNode, useState } from "react";
import { defineSlot } from "#renderer/lib/slot.tsx";

export const SidebarSlot = defineSlot();

export const SidebarActionsSlot = defineSlot();

interface Props {
  readonly footer: ReactNode;
  readonly children: ReactNode;
}

export const Sidebar = ({ footer, children }: Props) => {
  const [actions, setActions] = useState<HTMLElement | null>(null);

  return (
    <SidebarSlot.Fill>
      <ScrollArea className="flex-1">
        <nav className="flex flex-col gap-4 px-2 pt-0.5 pb-2">
          <SidebarActionsSlot.Target value={actions}>{children}</SidebarActionsSlot.Target>
        </nav>
      </ScrollArea>
      <footer className="shrink-0 px-2 pb-2">
        <div ref={setActions} className="peer empty:hidden" />
        <div className="flex items-center gap-1 peer-not-empty:hidden">{footer}</div>
      </footer>
    </SidebarSlot.Fill>
  );
};
