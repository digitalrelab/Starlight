import type { AgentProcess } from "@starlight/client";
import { Collapsible, Popover, PopoverContent, PopoverTrigger, useHasChanged, useHeld } from "@starlight/ui";
import { useDeferredValue } from "react";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { isShownServer } from "./chat-processes.ts";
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

interface ServerProps extends OutputProps {
  readonly animatesIn: boolean;
}

const Server = ({ chatId, server, animatesIn }: ServerProps) => {
  const shown = isShownServer(server);
  const entered = useDeferredValue<boolean>(true, !animatesIn);
  const held = useHeld(server, !shown);
  return (
    <Collapsible.Root open={shown && entered} render={<li inert={!shown} className="empty:hidden" />}>
      <Collapsible.Panel>
        <div className="py-0.5">
          <ProcessRow chatId={chatId} process={held} trigger={<Output chatId={chatId} server={held} />} />
        </div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
};

interface Props {
  readonly chatId: string;
  readonly servers: ReadonlyArray<AgentProcess>;
}

export const ServerList = ({ chatId, servers }: Props) => {
  const animatesIn = useHasChanged(servers.map(({ id }) => id).join());
  return (
    <ul className="-my-0.5 flex flex-col">
      {servers.map((server) => (
        <Server key={server.id} chatId={chatId} server={server} animatesIn={animatesIn} />
      ))}
    </ul>
  );
};
