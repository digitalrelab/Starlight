import { cn, Icon, type IconProps, ScrollArea } from "@starlight/ui";
import type { ReactNode } from "react";
import { ComposerTrayTop } from "#renderer/features/agent/composer-tray.tsx";
import { formatNumber } from "#renderer/lib/format.ts";

const ICON_SIZE = 18;

interface RootProps {
  readonly aside?: ReactNode;
  readonly actions: ReactNode;
  readonly children: ReactNode;
}

const Root = ({ aside, actions, children }: RootProps) => (
  <section aria-label="Needs your OK" className="flex max-h-[min(30rem,50dvh)] flex-col gap-4 p-4">
    <ComposerTrayTop className="gap-4">{children}</ComposerTrayTop>
    <footer className="flex shrink-0 items-center gap-4">
      <div className="min-w-0 flex-1">{aside}</div>
      <div className="flex shrink-0 gap-1">{actions}</div>
    </footer>
  </section>
);

interface HeaderProps {
  readonly icon: IconProps["icon"];
  readonly tile: string;
  readonly title: string;
  readonly description?: string;
  readonly others: number;
}

const Header = ({ icon, tile, title, description, others }: HeaderProps) => (
  <header className="flex shrink-0 items-center gap-3">
    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", tile)}>
      <Icon icon={icon} size={ICON_SIZE} />
    </span>
    <div className="flex min-w-0 flex-1 flex-col">
      <h2>{title}</h2>
      {description ? (
        <p className="line-clamp-3 wrap-anywhere text-subtle select-text">{description}</p>
      ) : null}
    </div>
    {others > 0 ? <span className="shrink-0 text-subtle">{formatNumber(others)} more waiting</span> : null}
  </header>
);

const Body = ({ children }: { readonly children: ReactNode }) => (
  <ScrollArea className="-m-1" contentClassName="flex flex-col gap-3 p-1 select-text">
    {children}
  </ScrollArea>
);

export const TrayCard = { Root, Header, Body };
