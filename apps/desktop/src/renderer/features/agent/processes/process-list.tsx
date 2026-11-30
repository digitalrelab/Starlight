import type { AgentProcess } from "@starlight/client";
import { cn, Icon } from "@starlight/ui";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { EndButton } from "./end-button.tsx";
import { OutputPopover } from "./output-popover.tsx";
import { processLook } from "./process-look.ts";
import { Uptime } from "./uptime.tsx";

interface ItemProps {
  readonly chatId: string;
  readonly process: AgentProcess;
}

const Detail = ({ process: { kind, status, startedAt } }: Pick<ItemProps, "process">) => {
  if (status._tag === "Stopping") return "Stopping…";
  if (status._tag === "Failed") return "Crashed";
  if (status._tag !== "Running") return null;
  if (kind === "task") return <Uptime since={startedAt} />;
  if (status.ports.length === 0) return "Running";
  return status.ports.map((port) => (
    <a
      key={port}
      href={`http://localhost:${port}`}
      target="_blank"
      rel="noreferrer"
      className="pointer-events-auto mr-2 rounded-sm tabular-nums focus-ring hover:text-default hover:underline"
    >
      localhost:{port}
    </a>
  ));
};

const Item = ({ chatId, process }: ItemProps) => {
  const { name, kind, status } = process;
  const { icon, color = "text-subtle" } = processLook(kind, status._tag === "Failed");
  return (
    <li className="group/process relative flex items-center gap-2 py-1.5 pr-1 pl-1.5">
      <OutputPopover
        chatId={chatId}
        process={process}
        side="left"
        trigger={
          <button
            type="button"
            aria-label={`Show ${reveal(name)}’s output`}
            className="absolute inset-0 rounded-md focus-ring group-hover/process:bg-neutral-subtle-hovered data-[popup-open]:bg-neutral-subtle-hovered"
          />
        }
      />
      <div className="pointer-events-none relative flex min-w-0 flex-1 gap-2">
        <Icon icon={icon} className={cn("mt-0.5 shrink-0", color)} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate">{reveal(name)}</span>
          <span className="min-h-5 text-sm text-subtle">
            <Detail process={process} />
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
