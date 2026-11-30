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
import { FAILED } from "#renderer/features/agent/status-looks.ts";
import { formatNumber } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { ProcessList } from "./process-list.tsx";

const STATES = { Running: "running", Stopping: "stopping", Failed: "failed" };

type Tag = keyof typeof STATES;

const TAGS: ReadonlyArray<Tag> = ["Running", "Stopping", "Failed"];

const summaryOf = (processes: ReadonlyArray<AgentProcess>) => {
  const [first, ...others] = processes;
  if (first && others.length === 0) return `${reveal(first.name)} · ${STATES[first.status._tag]}`;
  return TAGS.flatMap((tag) => {
    const count = processes.filter(({ status }) => status._tag === tag).length;
    return count === 0 ? [] : [`${formatNumber(count)} ${STATES[tag]}`];
  }).join(" · ");
};

interface Props {
  readonly chatId: string;
  readonly processes: ReadonlyArray<AgentProcess>;
}

export const ProcessStatus = ({ chatId, processes }: Props) => {
  const { shown, popup } = useLingeringPopup(processes.length > 0);
  if (!shown) return null;

  const failed = processes.some(({ status }) => status._tag === "Failed");
  return (
    <Popover {...popup}>
      <PopoverTrigger
        render={
          <Button className="mb-2 h-control-sm max-w-full text-sm text-subtle">
            {failed ? (
              <Icon icon={FAILED.icon} size={14} className={FAILED.color} />
            ) : (
              <Icon icon={CommandLineIcon} size={14} />
            )}
            <span className="truncate">{summaryOf(processes) || "Nothing running"}</span>
          </Button>
        }
      />
      <PopoverContent side="top" align="start" aria-label="Processes" className="w-72">
        <ScrollArea>
          <ProcessList chatId={chatId} processes={processes} />
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
};
