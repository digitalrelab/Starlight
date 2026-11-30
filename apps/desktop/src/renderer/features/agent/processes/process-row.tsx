import type { AgentProcess } from "@starlight/client";
import { buttonStyle, cn } from "@starlight/ui";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { ProcessActions } from "./process-actions.tsx";
import { Uptime } from "./uptime.tsx";

interface Props {
  readonly chatId: string;
  readonly process: AgentProcess;
}

const Detail = ({ process: { status, startedAt } }: Pick<Props, "process">) => {
  switch (status._tag) {
    case "Running":
      return (
        <>
          Running for <Uptime since={startedAt} />
        </>
      );
    case "Stopping":
      return "Stopping…";
    case "Failed":
      return status.message;
  }
};

export const ProcessRow = ({ chatId, process }: Props) => {
  const { name, command, status } = process;
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <div className="mr-auto flex min-w-0 flex-col">
          <span title={reveal(command)} className="truncate">
            {reveal(name)}
          </span>
          <span className={cn("text-sm", status._tag === "Failed" ? "text-danger" : "text-subtle")}>
            <Detail process={process} />
          </span>
        </div>
        <ProcessActions chatId={chatId} process={process} />
      </div>
      {status._tag === "Running" && status.ports.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {status.ports.map((port) => (
            <a
              key={port}
              href={`http://localhost:${port}`}
              target="_blank"
              rel="noreferrer"
              className={buttonStyle("secondary", "h-control-sm px-2 text-sm tabular-nums")}
            >
              localhost:{port}
            </a>
          ))}
        </div>
      ) : null}
    </li>
  );
};
