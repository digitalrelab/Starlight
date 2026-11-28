import { Add01Icon, Search01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Card, IconButton } from "@starlight/ui";
import { type ReactNode, useState } from "react";
import {
  COMMAND_PALETTE_SHORTCUT,
  CREATE_PALETTE_SHORTCUT,
  openCommandPalette,
  openCreatePalette,
} from "#renderer/features/navigation/command-palette.ts";
import { HistoryControls } from "#renderer/features/history/history-controls.tsx";
import { PageHeaderHost } from "#renderer/features/shell/page-header.tsx";
import { SidebarSlot } from "#renderer/features/shell/sidebar.tsx";

export const AppShell = ({ children }: { readonly children: ReactNode }) => {
  const [sidebar, setSidebar] = useState<HTMLElement | null>(null);

  return (
    <div className="flex h-full">
      <aside className="flex w-60 shrink-0 flex-col">
        <div className="flex h-titlebar shrink-0 items-center justify-end px-2 app-drag">
          <div className="flex items-center app-no-drag">
            <IconButton
              label="Search"
              icon={Search01Icon}
              shortcut={COMMAND_PALETTE_SHORTCUT}
              onClick={() => openCommandPalette()}
            />
            <IconButton
              label="New"
              icon={Add01Icon}
              shortcut={CREATE_PALETTE_SHORTCUT}
              onClick={openCreatePalette}
            />
          </div>
        </div>
        <div ref={setSidebar} className="flex min-h-0 flex-1 flex-col" />
      </aside>
      <Card
        surface="panel"
        render={<main />}
        className="my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden"
      >
        <PageHeaderHost leading={<HistoryControls />}>
          <SidebarSlot.Target value={sidebar}>{children}</SidebarSlot.Target>
        </PageHeaderHost>
      </Card>
    </div>
  );
};
