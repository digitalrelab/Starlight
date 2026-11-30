import type { AgentProcess } from "@starlight/client";
import { Popover, PopoverContent, type PopoverContentProps, PopoverTrigger } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { Terminal } from "./terminal.tsx";

interface TerminalProps {
  readonly chatId: string;
  readonly process: AgentProcess;
}

const LiveTerminal = ({ chatId, process: { id, command, directory, status } }: TerminalProps) => {
  const { queries } = useStarlight();
  const { data } = useQuery(queries.processOutput(chatId, id));
  return (
    <Terminal
      command={command}
      directory={directory}
      output={data?.text ?? ""}
      failure={status._tag === "Failed" ? status.message : null}
    />
  );
};

interface Props extends TerminalProps, Pick<PopoverContentProps, "side"> {
  readonly trigger: ReactElement;
}

export const OutputPopover = ({ side, trigger, ...terminal }: Props) => (
  <Popover>
    <PopoverTrigger render={trigger} />
    <PopoverContent
      side={side}
      align="start"
      aria-label={`${reveal(terminal.process.name)}’s output`}
      className="max-h-[min(24rem,var(--available-height))] w-[min(32rem,var(--available-width))] p-0"
    >
      <LiveTerminal {...terminal} />
    </PopoverContent>
  </Popover>
);
