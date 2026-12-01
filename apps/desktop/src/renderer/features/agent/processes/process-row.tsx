import type { AgentProcess } from "@starlight/client";
import { Icon } from "@starlight/icons";
import { cn, rowStyle } from "@starlight/ui";
import type { ComponentProps, ReactNode } from "react";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { EndButton } from "./end-button.tsx";
import { OpenButton } from "./open-button.tsx";
import { ProcessDetail } from "./process-detail.tsx";
import { processLook } from "./process-look.ts";

interface TriggerProps extends Omit<ComponentProps<"button">, "className"> {
  readonly name: string;
}

export const ProcessTrigger = ({ name, ...props }: TriggerProps) => (
  <button
    type="button"
    aria-label={`Show ${reveal(name)}’s output`}
    {...props}
    className="absolute inset-0 -z-10 rounded-md focus-visible:ring-inset focus-ring"
  />
);

interface Props {
  readonly chatId: string;
  readonly process: AgentProcess;
  readonly trigger: ReactNode;
  readonly children?: ReactNode;
}

export const ProcessRow = ({ chatId, process, trigger, children }: Props) => {
  const { name, kind, status } = process;
  const detailed = kind === "server";
  const { icon, color = "text-subtle" } = processLook(kind, status._tag === "Failed");
  return (
    <div className="rounded-md hover:bg-neutral-subtle-hovered engaged:bg-neutral-subtle-hovered">
      <div className={cn(rowStyle(detailed), "relative isolate items-start py-1.5 pr-1")}>
        {trigger}
        <span className={cn("pointer-events-none flex h-5 shrink-0 items-center", color)}>
          <Icon icon={icon} />
        </span>
        <span className="pointer-events-none flex min-w-0 flex-1 flex-col">
          <span className="truncate">{reveal(name)}</span>
          {detailed ? (
            <span className="truncate text-sm text-subtle tabular-nums">
              <ProcessDetail process={process} />
            </span>
          ) : null}
        </span>
        <span className="pointer-events-none flex h-5 shrink-0 items-center [&>button]:pointer-events-auto">
          {detailed ? (
            <OpenButton process={process} />
          ) : (
            <span className="mr-1 text-sm text-subtlest tabular-nums">
              <ProcessDetail process={process} />
            </span>
          )}
          <EndButton chatId={chatId} process={process} />
        </span>
      </div>
      {children}
    </div>
  );
};
