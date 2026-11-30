import type { AgentProcess } from "@starlight/client";
import { createContext } from "react";

export const ChatProcesses = createContext<ReadonlyArray<AgentProcess>>([]);

const isLive = ({ status: { _tag } }: AgentProcess) => _tag === "Running" || _tag === "Stopping";

const isUndismissedCrash = ({ status, dismissed }: AgentProcess) => status._tag === "Failed" && !dismissed;

export const shownServers = (processes: ReadonlyArray<AgentProcess>) =>
  processes.filter((each) => each.kind === "server" && (isLive(each) || isUndismissedCrash(each)));

export const runningTasks = (processes: ReadonlyArray<AgentProcess>) =>
  processes.filter((each) => each.kind === "task" && isLive(each));
