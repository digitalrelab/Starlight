import { ArrowRight01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Collapsible as BaseCollapsible } from "@base-ui/react";
import { cn } from "cn";
import type { ComponentProps } from "react";
import { Icon, type IconProps } from "./icon.tsx";

interface TriggerProps extends Omit<ComponentProps<typeof BaseCollapsible.Trigger>, "className"> {
  readonly className?: string;
}

const Trigger = ({ className, ...props }: TriggerProps) => (
  <BaseCollapsible.Trigger className={cn("group", className)} {...props} />
);

interface PanelProps extends Omit<ComponentProps<typeof BaseCollapsible.Panel>, "className"> {
  readonly className?: string;
}

const Panel = ({ className, ...props }: PanelProps) => (
  <BaseCollapsible.Panel
    className={cn(
      "h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-[ending-style]:h-0 data-[starting-style]:h-0",
      className,
    )}
    {...props}
  />
);

const Indicator = ({ className, ...props }: Omit<IconProps, "icon">) => (
  <Icon
    icon={ArrowRight01Icon}
    className={cn(
      "text-subtle transition-transform duration-200 group-data-[panel-open]:rotate-90",
      className,
    )}
    {...props}
  />
);

const Summary = ({ className, children, ...props }: TriggerProps) => (
  <Trigger
    className={cn(
      "flex h-control w-fit min-w-0 items-center gap-1.5 rounded-md px-1.5 select-none focus-ring hover:bg-neutral-subtle-hovered",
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
