import type { AgentProcess } from "@starlight/client";
import { formatList } from "#renderer/lib/format.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { isLive } from "./chat-processes.ts";

export const stoppingNotice = (processes: ReadonlyArray<AgentProcess>, since: number) => {
  const names = processes
    .filter((process) => isLive(process) && process.startedAt >= since)
    .map(({ name }) => `“${reveal(name)}”`);
  return names.length === 0 ? "" : ` ${formatList(names)} will stop.`;
};
