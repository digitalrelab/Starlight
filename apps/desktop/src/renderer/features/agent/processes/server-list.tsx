import type { AgentProcess } from "@starlight/client";
import { Popover, PopoverContent, PopoverTrigger } from "@starlight/ui";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { LiveTerminal } from "./live-terminal.tsx";
import { ProcessRow, ProcessTrigger } from "./process-row.tsx";

interface OutputProps {
  readonly chatId: string;
  readonly server: AgentProcess;
}

const Output = ({ chatId, server }: OutputProps) => (
  <Popover>
    <PopoverTrigger render={<ProcessTrigger name={server.name} />} />
    <PopoverContent
      side="left"
      align="start"
      aria-label={`${reveal(server.name)}’s output`}
      className="max-h-[min(24rem,var(--available-height))] w-[min(32rem,var(--available-width))] p-0"
    >
      <div className="flex min-h-0 flex-col bg-surface-sunken">
        <LiveTerminal chatId={chatId} process={server} />
      </div>
    </PopoverContent>
  </Popover>
);

interface Props {
  readonly chatId: string;
  readonly servers: ReadonlyArray<AgentProcess>;
}

export const ServerList = ({ chatId, servers }: Props) => (
  <ul className="flex flex-col gap-1">
    {servers.map((server) => (
      <ProcessRow
        key={server.id}
        chatId={chatId}
        process={server}
        trigger={<Output chatId={chatId} server={server} />}
      />
    ))}
  </ul>
);
