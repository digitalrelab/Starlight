import type { ReactNode } from "react";
import { Card } from "./card.tsx";
import { Collapsible } from "./collapsible.tsx";

interface PanelCardProps {
  readonly title: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly aside?: ReactNode;
  readonly children: ReactNode;
}

export const PanelCard = ({ title, open, onOpenChange, aside, children }: PanelCardProps) => (
  <Collapsible.Root open={open} onOpenChange={onOpenChange} render={<Card className="shrink-0" />}>
    <div className="flex items-center gap-2 p-1.5">
      <Collapsible.Summary className="mr-auto">{title}</Collapsible.Summary>
      {aside ? <div className="flex shrink-0 items-center gap-2">{aside}</div> : null}
    </div>
    <Collapsible.Panel>{children}</Collapsible.Panel>
  </Collapsible.Root>
);
