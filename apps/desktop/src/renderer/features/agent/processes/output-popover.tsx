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

const failureOf = ({ status }: AgentProcess, isUnavailable: boolean) => {
  if (isUnavailable) return "Couldn’t load the output";
  return status._tag === "Failed" ? status.message : null;
};

const LiveTerminal = ({ chatId, process }: TerminalProps) => {
  const { id, command, directory } = process;
  const { queries } = useStarlight();
  const { data, isError } = useQuery(queries.processOutput(chatId, id));
  return (
    <Terminal
      command={command}
      directory={directory}
      output={data?.text ?? ""}
      failure={failureOf(process, isError)}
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
