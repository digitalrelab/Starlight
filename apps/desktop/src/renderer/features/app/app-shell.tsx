import { PlusIcon, SearchIcon } from "@starlight/icons";
import { Card, IconButton, ResizeHandle } from "@starlight/ui";
import { type ReactNode, useId, useState } from "react";
import logo from "#build/icon.svg?url";
import { COMMAND_PALETTE, CREATE_PALETTE } from "#shared/menu-commands.ts";
import {
  COMMAND_PALETTE_SHORTCUT,
  CREATE_PALETTE_SHORTCUT,
  openCommandPalette,
  openCreatePalette,
} from "#renderer/features/navigation/command-palette.ts";
import { HistoryControls } from "#renderer/features/history/history-controls.tsx";
import { PageHeaderHost } from "#renderer/features/shell/page-header.tsx";
import { SidebarSlot } from "#renderer/features/shell/sidebar.tsx";
import { WindowStrip } from "#renderer/features/shell/window-strip.tsx";
import { windowControlsSide } from "#renderer/lib/bridge.ts";
import { TargetMenu } from "#renderer/lib/target-menu.tsx";
import { MENU_TARGETS } from "./menu-targets.tsx";
import { useSidebarWidth } from "./sidebar-width.ts";

export const AppShell = ({ children }: { readonly children: ReactNode }) => {
  const [sidebar, setSidebar] = useState<HTMLElement | null>(null);
  const sidebarId = useId();
  const width = useSidebarWidth();

  return (
    <div className="flex h-full">
      <aside
        id={sidebarId}
        className="flex shrink-0 flex-col"
        style={{ width: width.size, maxWidth: width.max }}
      >
        <div className="flex h-titlebar shrink-0 items-center px-2 app-drag">
          {windowControlsSide === "right" ? <img src={logo} alt="" className="ml-1 size-6" /> : null}
          <div className="ml-auto flex items-center app-no-drag">
            <IconButton
              label={COMMAND_PALETTE.label}
              icon={SearchIcon}
              shortcut={COMMAND_PALETTE_SHORTCUT}
              onClick={() => openCommandPalette()}
            />
            <IconButton
              label={CREATE_PALETTE.label}
              icon={PlusIcon}
              shortcut={CREATE_PALETTE_SHORTCUT}
              onClick={openCreatePalette}
            />
          </div>
        </div>
        <div ref={setSidebar} className="flex min-h-0 flex-1 flex-col" />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <WindowStrip />
        <div className="flex min-h-0 flex-1">
          <Card
            surface="panel"
            render={<main />}
            className="order-last my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden"
          >
            <PageHeaderHost leading={<HistoryControls />}>
              <SidebarSlot.Target value={sidebar}>
                <TargetMenu targets={MENU_TARGETS}>{children}</TargetMenu>
              </SidebarSlot.Target>
            </PageHeaderHost>
          </Card>
          <ResizeHandle
            controls={sidebarId}
            label="Resize sidebar"
            className="my-2 -mr-1 w-2 app-no-drag"
            {...width}
          />
        </div>
      </div>
    </div>
  );
};
