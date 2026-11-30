import { ArrowRight01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Collapsible as BaseCollapsible } from "@base-ui/react";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import { Icon, type IconProps } from "./icon.tsx";
import { GLIDE_MS } from "./motion.ts";
import { rowStyle } from "./row.ts";

const GLIDE = { transitionDuration: `${GLIDE_MS}ms` };

interface TriggerProps extends Omit<ComponentProps<typeof BaseCollapsible.Trigger>, "className"> {
  readonly className?: string;
}

const Trigger = ({ className, ...props }: TriggerProps) => (
  <BaseCollapsible.Trigger className={cn("group", className)} {...props} />
);

interface PanelProps {
  readonly className?: string;
  readonly children: ReactNode;
}

const Panel = ({ className, children }: PanelProps) => (
  <BaseCollapsible.Panel
    className={cn(
      "group/panel flex h-(--collapsible-panel-height) flex-col justify-end overflow-hidden transition-[height] data-[ending-style]:h-0 data-[starting-style]:h-0 motion-reduce:transition-none",
      className,
    )}
    style={GLIDE}
  >
    <div className="shrink-0 transition-opacity duration-150 group-data-[ending-style]/panel:opacity-0 group-data-[starting-style]/panel:opacity-0 motion-reduce:transition-none">
      {children}
    </div>
  </BaseCollapsible.Panel>
);

const Indicator = ({ className }: Pick<IconProps, "className">) => (
  <Icon
    icon={ArrowRight01Icon}
    className={cn(
      "text-subtle transition-transform duration-200 group-data-[panel-open]:rotate-90",
      className,
    )}
  />
);

const Summary = ({ className, children, ...props }: TriggerProps) => (
  <Trigger
    className={cn(
      rowStyle(false),
      "w-fit min-w-0 items-center gap-1.5 select-none focus-ring hover:bg-neutral-subtle-hovered",
      className,
    )}
    {...props}
  >
    <span className="truncate">{children}</span>
    <Indicator />
  </Trigger>
);

export const Collapsible = {
  Root: BaseCollapsible.Root,
  Trigger,
  Panel,
  Indicator,
  Summary,
};
