import type { AgentProcess } from "@starlight/client";
import { buttonStyle } from "@starlight/ui";
import { ProcessLine } from "./process-line.tsx";

const Ports = ({ status }: Pick<AgentProcess, "status">) =>
  status._tag === "Running" && status.ports.length > 0 ? (
    <div className="flex flex-wrap gap-1 px-1.5 pb-1">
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
  ) : null;

interface Props {
  readonly chatId: string;
  readonly processes: ReadonlyArray<AgentProcess>;
}

export const ProcessList = ({ chatId, processes }: Props) => (
  <ul className="flex flex-col gap-1">
    {processes.map((process) => (
      <li key={process.id}>
        <ProcessLine chatId={chatId} process={process} />
        <Ports status={process.status} />
      </li>
    ))}
  </ul>
);
