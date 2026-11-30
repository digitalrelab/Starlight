import type { AgentProcess } from "@starlight/client";
import { Button, Icon, Popover, PopoverContent, PopoverTrigger, ScrollArea } from "@starlight/ui";
import { formatNumber } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { EndButton } from "./end-button.tsx";
import { OutputPopover } from "./output-popover.tsx";
import { ProcessList } from "./process-list.tsx";
import { processLook } from "./process-look.ts";
import { Uptime } from "./uptime.tsx";

const ICON = <Icon icon={processLook("task", false).icon} className="shrink-0 text-subtle" />;

interface TaskProps {
  readonly chatId: string;
  readonly task: AgentProcess;
}

const Task = ({ chatId, task }: TaskProps) => (
  <div className="flex min-w-0 items-center gap-1">
    <OutputPopover
      chatId={chatId}
      process={task}
      side="top"
      trigger={
        <Button className="min-w-0 px-1.5 data-[popup-open]:bg-neutral-subtle-hovered">
          {ICON}
          <span className="truncate">{reveal(task.name)}</span>
          <span className="shrink-0 text-subtle">
            · {task.status._tag === "Stopping" ? "Stopping…" : <Uptime since={task.startedAt} />}
          </span>
        </Button>
      }
    />
    <EndButton chatId={chatId} process={task} />
  </div>
);

const TaskGroup = ({ chatId, tasks }: Props) => (
  <Popover>
    <PopoverTrigger
      render={
        <Button className="px-1.5 data-[popup-open]:bg-neutral-subtle-hovered">
          {ICON}
          {formatNumber(tasks.length)} running
        </Button>
      }
    />
    <PopoverContent side="top" align="start" aria-label="Running tasks" className="w-72 p-1.5">
      <ScrollArea>
        <ProcessList chatId={chatId} processes={tasks} />
      </ScrollArea>
    </PopoverContent>
  </Popover>
);

interface Props {
  readonly chatId: string;
  readonly tasks: ReadonlyArray<AgentProcess>;
}

export const RunningTasks = ({ chatId, tasks }: Props) => {
  const [first, ...others] = tasks;
  return first ? (
    <div className="mb-2 flex">
      {others.length === 0 ? (
        <Task chatId={chatId} task={first} />
      ) : (
        <TaskGroup chatId={chatId} tasks={tasks} />
      )}
    </div>
  ) : null;
};
