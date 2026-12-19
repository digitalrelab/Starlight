import { Icon, type IconProps } from "@starlight/icons";
import { cn, ScrollArea } from "@starlight/ui";
import type { ReactNode } from "react";
import { CHAT_STATUS_LOOKS } from "#renderer/features/agent/status-looks.ts";
import { formatNumber } from "#renderer/lib/format.ts";
import { AskedBy } from "./asked-by.tsx";
import type { RequestProps } from "./card-props.ts";

const ICON_SIZE = 18;

interface RootProps {
  readonly aside?: ReactNode;
  readonly actions: ReactNode;
  readonly children: ReactNode;
}

const Root = ({ aside, actions, children }: RootProps) => (
  <section aria-label={CHAT_STATUS_LOOKS.waiting.label} className="flex min-h-0 flex-col gap-4 p-4">
    {children}
    <footer className="flex shrink-0 items-center gap-4">
      <div className="min-w-0 flex-1">{aside}</div>
      <div className="flex shrink-0 gap-1">{actions}</div>
    </footer>
  </section>
);

interface HeaderProps extends RequestProps {
  readonly icon: IconProps["icon"];
  readonly tile: string;
  readonly title: string;
  readonly description?: string;
}

const Header = ({ icon, tile, title, description, requesterId, others }: HeaderProps) => (
  <header className="flex shrink-0 items-center gap-3 has-[p]:items-start">
    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", tile)}>
      <Icon icon={icon} size={ICON_SIZE} />
    </span>
    <div className="flex min-w-0 flex-1 flex-col">
      <h2>{title}</h2>
      <AskedBy id={requesterId} />
      {description ? (
        <p className="line-clamp-3 wrap-anywhere text-subtle select-text">{description}</p>
      ) : null}
    </div>
    {others > 0 ? <span className="shrink-0 text-subtle">{formatNumber(others)} more waiting</span> : null}
  </header>
);

interface BodyProps {
  readonly className?: string;
  readonly children: ReactNode;
}

const Body = ({ className, children }: BodyProps) => (
  <ScrollArea className="-m-1" contentClassName={cn("flex flex-col gap-3 p-1 select-text", className)}>
    {children}
  </ScrollArea>
);

export const TrayCard = { Root, Header, Body };
