import type { AgentProcess } from "@starlight/client";
import { useQuery } from "@tanstack/react-query";
import { useStarlight } from "#renderer/lib/context.ts";

const failureOf = ({ status }: AgentProcess, isUnavailable: boolean) => {
  if (isUnavailable) return "Couldn’t load the output";
  return status._tag === "Failed" ? status.message : null;
};

export const useLiveOutput = (chatId: string, process: AgentProcess, enabled = true) => {
  const { id, command, directory } = process;
  const { queries } = useStarlight();
  const { data, isError } = useQuery({ ...queries.processOutput(chatId, id), enabled });
  return { command, directory, output: data?.text ?? "", failure: failureOf(process, isError) };
};
