import { CommandLineIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProcess } from "@starlight/client";
import {
  Button,
  Icon,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  useLingeringPopup,
} from "@starlight/ui";
import { formatNumber } from "#renderer/lib/format.ts";
import { ProcessList } from "./process-list.tsx";

interface Props {
  readonly chatId: string;
  readonly processes: ReadonlyArray<AgentProcess>;
}

export const ProcessesButton = ({ chatId, processes }: Props) => {
  const { shown, popup } = useLingeringPopup(processes.length > 0);
  if (!shown) return null;

  return (
    <div className="flex shrink-0 justify-end px-3 pt-2 @4xl/chat:hidden">
      <Popover {...popup}>
        <PopoverTrigger
          render={
            <Button intent="secondary" className="h-control-sm text-sm">
              <Icon icon={CommandLineIcon} size={14} />
              {formatNumber(processes.length)} {processes.length === 1 ? "process" : "processes"}
            </Button>
          }
        />
        <PopoverContent align="end" aria-label="Processes" className="w-72">
          <ScrollArea>
            <ProcessList chatId={chatId} processes={processes} />
          </ScrollArea>
        </PopoverContent>
      </Popover>
    </div>
  );
};
