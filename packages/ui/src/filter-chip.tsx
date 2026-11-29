import { Cancel01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import { Card } from "./card.tsx";
import { type Glyph, Icon, renderGlyph } from "./icon.tsx";

const SEGMENT = "flex min-w-0 shrink-0 items-center gap-1.5 border-r border-default px-2 last:border-r-0";

const INTERACTIVE =
  "max-w-56 outline-none hover:bg-neutral-subtle-hovered focus-visible:bg-neutral-subtle-hovered aria-expanded:bg-neutral-subtle-hovered";

const Root = ({ children }: { readonly children: ReactNode }) => (
  <Card
    render={<span />}
    className="inline-flex h-control-sm max-w-full items-stretch overflow-hidden rounded-md text-sm"
  >
    {children}
  </Card>
);

interface LabelProps {
  readonly icon: Glyph;
  readonly children: ReactNode;
}

const Label = ({ icon, children }: LabelProps) => (
  <span className={SEGMENT}>
    <span className="text-subtle">{renderGlyph(icon)}</span>
    <span className="truncate">{children}</span>
  </span>
);

const Button = ({ className, children, ...props }: ComponentProps<"button">) => (
  <button type="button" className={cn(SEGMENT, INTERACTIVE, className)} {...props}>
    <span className="truncate">{children}</span>
  </button>
);

interface RemoveProps {
  readonly label: string;
  readonly onRemove: () => void;
}

const Remove = ({ label, onRemove }: RemoveProps) => (
  <button
    type="button"
    aria-label={`Remove ${label.toLowerCase()} filter`}
    className={cn(SEGMENT, INTERACTIVE, "px-1.5 text-subtle hover:text-default")}
    onClick={onRemove}
  >
    <Icon icon={Cancel01Icon} size={14} />
  </button>
);

const Join = (props: Omit<ComponentProps<"button">, "className">) => (
  <button
    type="button"
    className="h-control-sm rounded-md px-1.5 text-sm text-subtle focus-ring hover:bg-neutral-subtle-hovered hover:text-default"
    {...props}
  />
);

export const FilterChip = { Root, Label, Button, Remove, Join };
