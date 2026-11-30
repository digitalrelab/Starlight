import { CommandLineIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProcess } from "@starlight/client";
import { Button, Icon, Popover, PopoverContent, PopoverTrigger, ScrollArea } from "@starlight/ui";
import { formatNumber } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { ProcessActions } from "./process-actions.tsx";
import { ProcessList } from "./process-list.tsx";
import { Uptime } from "./uptime.tsx";

const ICON = <Icon icon={CommandLineIcon} size={14} className="shrink-0" />;

interface Props {
  readonly chatId: string;
  readonly tasks: ReadonlyArray<AgentProcess>;
}

export const RunningTasks = ({ chatId, tasks }: Props) => {
  const [first, ...others] = tasks;
  if (!first) return null;

  if (others.length === 0)
    return (
      <div className="mb-2 flex h-control-sm items-center gap-1.5 px-2.5 text-sm text-subtle">
        {ICON}
        <span className="truncate">
          {reveal(first.name)} ·{" "}
          {first.status._tag === "Stopping" ? "Stopping…" : <Uptime since={first.startedAt} />}
        </span>
        <ProcessActions chatId={chatId} process={first} />
      </div>
    );

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button className="mb-2 h-control-sm text-sm text-subtle">
            {ICON}
            {formatNumber(tasks.length)} running
          </Button>
        }
      />
      <PopoverContent side="top" align="start" aria-label="Running tasks" className="w-72">
        <ScrollArea>
          <ProcessList chatId={chatId} processes={tasks} />
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
};
