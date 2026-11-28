import { Add01Icon, Search01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Card, IconButton, ScrollArea } from "@starlight/ui";
import type { ReactNode } from "react";
import {
  COMMAND_PALETTE_SHORTCUT,
  CREATE_PALETTE_SHORTCUT,
  openCommandPalette,
  openCreatePalette,
} from "#renderer/features/command-palette/command-palette.tsx";
import { HistoryControls } from "#renderer/features/history/history-controls.tsx";
import { PageHeaderHost } from "./page-header.tsx";

interface Props {
  readonly sidebar: ReactNode;
  readonly footer?: ReactNode;
  readonly children: ReactNode;
}

export const AppShell = ({ sidebar, footer, children }: Props) => (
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
      <ScrollArea className="flex-1">
        <nav className="flex flex-col gap-4 px-2 pt-0.5 pb-2">{sidebar}</nav>
      </ScrollArea>
      {footer ? <footer className="flex shrink-0 items-center gap-1 px-2 pb-2">{footer}</footer> : null}
    </aside>
    <Card
      surface="panel"
      render={<main />}
      className="my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden"
    >
      <PageHeaderHost leading={<HistoryControls />}>{children}</PageHeaderHost>
    </Card>
  </div>
);
