import type { AgentProcess } from "@starlight/client";
import { ProcessRow } from "./process-row.tsx";

interface Props {
  readonly chatId: string;
  readonly processes: ReadonlyArray<AgentProcess>;
}

export const ProcessList = ({ chatId, processes }: Props) => (
  <ul className="flex flex-col gap-3">
    {processes.map((process) => (
      <ProcessRow key={process.id} chatId={chatId} process={process} />
    ))}
  </ul>
);
