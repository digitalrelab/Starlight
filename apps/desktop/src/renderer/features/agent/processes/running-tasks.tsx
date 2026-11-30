import type { AgentProcess } from "@starlight/client";
import { Button, Icon, Popover, PopoverContent, PopoverTrigger, ScrollArea } from "@starlight/ui";
import { formatNumber } from "#renderer/lib/format.ts";
import { PROCESS_ICONS } from "./process-icons.ts";
import { ProcessLine } from "./process-line.tsx";
import { ProcessList } from "./process-list.tsx";

interface Props {
  readonly chatId: string;
  readonly tasks: ReadonlyArray<AgentProcess>;
}

export const RunningTasks = ({ chatId, tasks }: Props) => {
  const [first, ...others] = tasks;
  if (!first) return null;
  if (others.length === 0)
    return (
      <div className="mb-2 flex">
        <ProcessLine chatId={chatId} process={first} />
      </div>
    );

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button className="mb-2 h-8 px-1.5">
            <Icon icon={PROCESS_ICONS.task} className="text-subtle" />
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
