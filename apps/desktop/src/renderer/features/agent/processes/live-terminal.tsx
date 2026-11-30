import type { AgentProcess } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import type { ComponentProps } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { Terminal } from "./terminal.tsx";

const failureOf = ({ status }: AgentProcess, isUnavailable: boolean) => {
  if (isUnavailable) return "Couldn’t load the output";
  return status._tag === "Failed" ? status.message : null;
};

interface Props extends Pick<ComponentProps<typeof Terminal>, "contentClassName"> {
  readonly chatId: string;
  readonly process: AgentProcess;
}

export const LiveTerminal = ({ chatId, process, ...props }: Props) => {
  const { id, command, directory } = process;
  const { queries } = useStarlight();
  const { data, isError } = useQuery(queries.processOutput(chatId, id));
  return (
    <Terminal
      {...props}
      command={command}
      directory={directory}
      output={data?.text ?? ""}
      failure={failureOf(process, isError)}
    />
  );
};
