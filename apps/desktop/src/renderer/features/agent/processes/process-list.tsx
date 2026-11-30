import type { AgentProcess } from "@starlight/client";
import { cn, Icon } from "@starlight/ui";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { EndButton } from "./end-button.tsx";
import { OutputPopover } from "./output-popover.tsx";
import { ProcessDetail } from "./process-detail.tsx";
import { processLook } from "./process-look.ts";

interface ItemProps {
  readonly chatId: string;
  readonly process: AgentProcess;
}

const Item = ({ chatId, process }: ItemProps) => {
  const { name, kind, status } = process;
  const { icon, color = "text-subtle" } = processLook(kind, status._tag === "Failed");
  return (
    <li className="group/process relative isolate flex items-center gap-2 py-1.5 pr-1 pl-1.5">
      <OutputPopover
        chatId={chatId}
        process={process}
        side="left"
        trigger={
          <button
            type="button"
            aria-label={`Show ${reveal(name)}’s output`}
            className="absolute inset-0 -z-10 rounded-md focus-ring group-hover/process:bg-neutral-subtle-hovered highlighted:bg-neutral-subtle-hovered"
          />
        }
      />
      <div className="pointer-events-none flex min-w-0 flex-1 gap-2">
        <Icon icon={icon} className={cn("mt-0.5 shrink-0", color)} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate">{reveal(name)}</span>
          <span className="min-h-5 text-sm text-subtle">
            <ProcessDetail process={process} />
          </span>
        </div>
      </div>
      <EndButton chatId={chatId} process={process} />
    </li>
  );
};

interface Props {
  readonly chatId: string;
  readonly processes: ReadonlyArray<AgentProcess>;
}

export const ProcessList = ({ chatId, processes }: Props) => (
  <ul className="flex flex-col">
    {processes.map((process) => (
      <Item key={process.id} chatId={chatId} process={process} />
    ))}
  </ul>
);
