import { cn, Collapsible, Icon, type IconProps } from "@starlight/ui";
import { createContext, type ReactNode, use } from "react";
import { useTranscriptPanel } from "./use-transcript-panel.ts";

const InToggle = createContext(false);

export interface StepLook {
  readonly icon: IconProps["icon"];
  readonly color?: string;
}

interface LineProps {
  readonly look?: StepLook;
  readonly emphasized?: boolean;
  readonly children: ReactNode;
}

export const StepLine = ({ look, emphasized = false, children }: LineProps) => {
  const inToggle = use(InToggle);
  const Line = inToggle ? "span" : "div";
  return (
    <Line
      className={cn(
        "flex chat-step-text group-hover/toggle:text-default",
        emphasized ? "text-default" : "text-subtle",
      )}
    >
      <span className="grid h-lh w-step-indent shrink-0 items-center *:col-start-1 *:row-start-1 *:size-step-icon">
        {look ? (
          <Icon
            icon={look.icon}
            className={cn(
              "transition-opacity group-hover/toggle:opacity-0 group-focus-visible/toggle:opacity-0 group-data-[panel-open]/open-arrow:opacity-0",
              look.color ?? "text-subtlest",
            )}
          />
        ) : null}
        {inToggle ? (
          <Collapsible.Indicator
            className={cn(
              look &&
                "opacity-0 transition group-hover/toggle:opacity-100 group-focus-visible/toggle:opacity-100 group-data-[panel-open]/open-arrow:opacity-100",
            )}
          />
        ) : null}
      </span>
      <Line className="flex min-w-0 grow items-baseline gap-2">{children}</Line>
    </Line>
  );
};

interface LabelProps {
  readonly running: boolean;
  readonly children: ReactNode;
}

export const StepLabel = ({ running, children }: LabelProps) => (
  <span className={cn("shrink-0", running ? "shimmer-text" : "text-subtlest")}>{children}</span>
);

interface ToggleProps {
  readonly id: string;
  readonly line: ReactNode;
  readonly showsArrowWhenOpen?: boolean;
  readonly children: ReactNode;
}

export const StepToggle = ({ id, line, showsArrowWhenOpen = false, children }: ToggleProps) => {
  const panel = useTranscriptPanel(id);
  return (
    <Collapsible.Root {...panel}>
      <Collapsible.Trigger
        className={cn(
          "group/toggle block max-w-full rounded-md text-left select-none focus-ring",
          showsArrowWhenOpen && "group/open-arrow",
        )}
      >
        <InToggle value>{line}</InToggle>
      </Collapsible.Trigger>
      <Collapsible.Panel>{children}</Collapsible.Panel>
    </Collapsible.Root>
  );
};
