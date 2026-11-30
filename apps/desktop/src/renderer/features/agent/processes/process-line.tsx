import { StopIcon } from "@hugeicons-pro/core-solid-rounded";
import { Cancel01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { AgentProcess } from "@starlight/client";
import { Icon, IconButton, Popover, PopoverContent, PopoverTrigger, ScrollArea } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { CommandBlock } from "#renderer/features/agent/approvals/command-block.tsx";
import { FAILED } from "#renderer/features/agent/status-looks.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatSpan, MINUTE_MS } from "#renderer/lib/format.ts";
import { reveal, revealLines } from "#renderer/lib/hidden-characters.ts";
import { useNow } from "#renderer/lib/use-now.ts";
import { PROCESS_ICONS } from "./process-icons.ts";
import { ProcessLog } from "./process-log.tsx";

interface Props {
  readonly chatId: string;
  readonly process: AgentProcess;
}

const State = ({ process: { status, startedAt } }: Pick<Props, "process">) => {
  const now = useNow(MINUTE_MS);
  switch (status._tag) {
    case "Running":
      return formatSpan(now - startedAt);
    case "Stopping":
      return "Stopping…";
    case "Stopped":
      return "Stopped";
    case "Finished":
      return "Finished";
    case "Failed":
      return "Crashed";
  }
};

const EndButton = ({ chatId, process: { id, name, status } }: Props) => {
  const { mutations } = useStarlight();
  const failed = status._tag === "Failed";
  const label = `${failed ? "Dismiss" : "Stop"} ${reveal(name)}`;
  const { mutate, isPending } = useMutation({
    ...(failed ? mutations.dismissProcess(chatId) : mutations.stopProcess(chatId)),
    meta: { failure: `Couldn’t ${failed ? "dismiss" : "stop"} ${reveal(name)}` },
  });
  return (
    <IconButton
      size="sm"
      icon={failed ? Cancel01Icon : StopIcon}
      label={label}
      disabled={isPending || status._tag === "Stopping"}
      onClick={() => mutate(id)}
    />
  );
};

export const ProcessLine = ({ chatId, process }: Props) => {
  const { id, kind, command, directory, status } = process;
  const name = reveal(process.name);
  return (
    <div className="flex min-w-0 items-center gap-1">
      <Popover>
        <PopoverTrigger className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 text-left focus-ring highlighted:bg-neutral-subtle-hovered data-[popup-open]:bg-neutral-subtle-hovered">
          {status._tag === "Failed" ? (
            <Icon icon={FAILED.icon} className={FAILED.color} />
          ) : (
            <Icon icon={PROCESS_ICONS[kind]} className="text-subtle" />
          )}
          <span className="truncate">{name}</span>
          <span className="mr-auto shrink-0 text-sm text-subtle">
            <State process={process} />
          </span>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          aria-label={`${name}’s output`}
          className="max-h-[min(30rem,var(--available-height))] w-[min(36rem,var(--available-width))] gap-3"
        >
          <ScrollArea className="max-h-32 shrink-0" contentClassName="select-text">
            <CommandBlock directory={directory}>{revealLines(command)}</CommandBlock>
          </ScrollArea>
          {status._tag === "Failed" ? <p className="text-sm text-danger">{status.message}</p> : null}
          <ProcessLog chatId={chatId} id={id} />
        </PopoverContent>
      </Popover>
      <EndButton chatId={chatId} process={process} />
    </div>
  );
};
