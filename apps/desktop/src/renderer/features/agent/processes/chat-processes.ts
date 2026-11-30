import type { AgentProcess } from "@starlight/client";

export const isLive = ({ status: { _tag } }: AgentProcess) => _tag === "Running" || _tag === "Stopping";

const isUndismissedCrash = ({ status, dismissed }: AgentProcess) => status._tag === "Failed" && !dismissed;

export const shownServers = (processes: ReadonlyArray<AgentProcess>) =>
  processes.filter((each) => each.kind === "server" && (isLive(each) || isUndismissedCrash(each)));

export const newestTasks = (processes: ReadonlyArray<AgentProcess>) =>
  processes.filter(({ kind }) => kind === "task").toSorted((a, b) => b.startedAt - a.startedAt);
