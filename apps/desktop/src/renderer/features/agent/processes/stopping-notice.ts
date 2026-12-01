import type { AgentProcess } from "@starlight/client";
import { formatList } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { isLive } from "./chat-processes.ts";

export const stoppingNames = (processes: ReadonlyArray<AgentProcess>, since: number) => {
  const names = processes
    .filter((process) => isLive(process) && process.startedAt >= since)
    .map(({ name }) => `“${reveal(name)}”`);
  return names.length === 0 ? null : formatList(names);
};

export const stoppingNotice = (processes: ReadonlyArray<AgentProcess>, since: number) => {
  const names = stoppingNames(processes, since);
  return names === null ? "" : ` ${names} will stop.`;
};
