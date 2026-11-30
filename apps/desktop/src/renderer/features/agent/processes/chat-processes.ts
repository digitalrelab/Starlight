import type { AgentProcess } from "@starlight/client";

export const isLive = ({ status: { _tag } }: AgentProcess) => _tag === "Running" || _tag === "Stopping";

export const isUndismissedCrash = ({ status, dismissed }: AgentProcess) =>
  status._tag === "Failed" && !dismissed;

export const isShownServer = (process: AgentProcess) =>
  process.kind === "server" && (isLive(process) || isUndismissedCrash(process));

export const serversByStart = (processes: ReadonlyArray<AgentProcess>) =>
  processes
    .filter(({ kind }) => kind === "server")
    .toSorted((a, b) => a.startedAt - b.startedAt || a.id.localeCompare(b.id));

export const newestTasks = (processes: ReadonlyArray<AgentProcess>) =>
  processes.filter(({ kind }) => kind === "task").toSorted((a, b) => b.startedAt - a.startedAt);
