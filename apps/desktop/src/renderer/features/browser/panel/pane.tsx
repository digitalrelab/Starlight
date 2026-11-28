import { Card } from "@starlight/ui";
import type { ReactNode } from "react";

export const COVER =
  "grid aspect-4/3 w-full shrink-0 place-items-center overflow-hidden rounded-md bg-surface-sunken";

export interface PaneProps {
  readonly elementId: string;
  readonly width: number;
}

interface Props extends PaneProps {
  readonly label: string;
  readonly children: ReactNode;
}

export const Pane = ({ elementId, width, label, children }: Props) => (
  <Card
    id={elementId}
    render={<aside />}
    aria-label={label}
    style={{ width }}
    className="flex h-full shrink-0 flex-col gap-3 overflow-hidden p-3"
  >
    {children}
  </Card>
);
