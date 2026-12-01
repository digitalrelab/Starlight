import { ListTooltip, ScrollArea } from "@starlight/ui";
import type { ReactNode, Ref } from "react";
import { defineSlot } from "#renderer/lib/slot.tsx";

export const SidebarSlot = defineSlot();

interface Props {
  readonly viewportRef?: Ref<HTMLDivElement>;
  readonly footer: ReactNode;
  readonly children: ReactNode;
}

export const Sidebar = ({ viewportRef, footer, children }: Props) => (
  <SidebarSlot.Fill>
    <ScrollArea ref={viewportRef} className="flex-1">
      <ListTooltip side="right">
        <nav className="flex flex-col gap-4 px-2 pt-0.5 pb-2">{children}</nav>
      </ListTooltip>
    </ScrollArea>
    <footer className="flex shrink-0 items-center gap-1 px-2 pb-2">{footer}</footer>
  </SidebarSlot.Fill>
);
