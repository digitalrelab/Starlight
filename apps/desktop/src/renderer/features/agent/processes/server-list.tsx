import type { AgentProcess } from "@starlight/client";
import { Popover, PopoverContent, PopoverTrigger } from "@starlight/ui";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { ProcessRow, ProcessTrigger } from "./process-row.tsx";
import { Terminal } from "./terminal.tsx";
import { useLiveOutput } from "./use-live-output.ts";

interface OutputProps {
  readonly chatId: string;
  readonly server: AgentProcess;
}

const LiveTerminal = ({ chatId, server }: OutputProps) => <Terminal {...useLiveOutput(chatId, server)} />;

const Output = ({ chatId, server }: OutputProps) => (
  <Popover>
    <PopoverTrigger render={<ProcessTrigger name={server.name} />} />
    <PopoverContent
      side="left"
      align="start"
      aria-label={`${reveal(server.name)}’s output`}
      className="max-h-[min(24rem,var(--available-height))] w-[min(32rem,var(--available-width))] bg-surface-sunken p-0"
    >
      <LiveTerminal chatId={chatId} server={server} />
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
      <li key={server.id}>
        <ProcessRow chatId={chatId} process={server} trigger={<Output chatId={chatId} server={server} />} />
      </li>
    ))}
  </ul>
);
