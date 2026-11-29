import { cn, Collapsible, Icon, type IconProps } from "@starlight/ui";
import type { ReactNode } from "react";

const ICON_SIZE = 14;

export interface StepLook {
  readonly icon: IconProps["icon"];
  readonly color?: string;
}

interface Props {
  readonly as?: "div" | "span";
  readonly look?: StepLook;
  readonly toggles?: boolean;
  readonly emphasized?: boolean;
  readonly children: ReactNode;
}

export const StepLine = ({
  as: Line = "div",
  look,
  toggles = false,
  emphasized = false,
  children,
}: Props) => (
  <Line
    className={cn(
      "flex gap-2.5 chat-text",
      emphasized ? "text-default" : "text-subtle",
      toggles && "group-hover/toggle:text-default",
    )}
  >
    <span className="grid h-lh shrink-0 place-items-center *:col-start-1 *:row-start-1">
      {look ? (
        <Icon
          icon={look.icon}
          size={ICON_SIZE}
          className={cn(
            look.color ?? "text-subtlest",
            toggles &&
              "transition-opacity group-hover/toggle:opacity-0 group-focus-visible/toggle:opacity-0 group-data-[panel-open]/block:opacity-0",
          )}
        />
      ) : null}
      {toggles ? (
        <Collapsible.Indicator
          size={ICON_SIZE}
          className={cn(
            look &&
              "opacity-0 transition group-hover/toggle:opacity-100 group-focus-visible/toggle:opacity-100 group-data-[panel-open]/block:opacity-100",
          )}
        />
      ) : null}
    </span>
    <Line className="flex min-w-0 grow items-baseline gap-2">{children}</Line>
  </Line>
);
