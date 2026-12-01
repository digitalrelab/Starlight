import { type StartedStep, SubagentId, type SubagentOutcome } from "@starlight/contracts";
import type { AgentTurnEvent } from "@starlight/core";
import { capitalized, startedBy } from "#adapters/agent.ts";
import type { AppServer } from "./app-server.ts";
import { type FollowedTurn, followTurn, stopTurn } from "./follow-turn.ts";
import type { Notification, SubagentActivity } from "./protocol.ts";

const OUTCOMES: Readonly<Record<string, SubagentOutcome>> = { completed: "done", interrupted: "stopped" };

const titleOf = (path: string) => capitalized(path.slice(path.lastIndexOf("/") + 1).replaceAll("_", " "));

interface Subagent {
  readonly started: Extract<AgentTurnEvent, { readonly _tag: "SubagentStarted" }>;
  firstTurnId?: PromiseWithResolvers<string> | undefined;
  turn?: FollowedTurn;
  running: boolean;
  report: string;
}

export const trackSubagents = (
  server: AppServer,
  mainThreadId: string,
  offer: (event: AgentTurnEvent) => void,
) => {
  const subagents = new Map<string, Subagent>();
  const unclaimedTurnIds = new Map<string, string | null>();

  const starterOf = (threadId: string) => startedBy(threadId === mainThreadId ? undefined : threadId);

  const owns = (threadId: string) => threadId === mainThreadId || subagents.has(threadId);

  const begin = (subagent: Subagent, turnId: Promise<string>) => {
    subagent.turn = { ...followTurn(server, turnId), started: Promise.resolve() };
    subagent.running = true;
    subagent.report = "";
    offer(subagent.started);
  };

  const register = (parentId: string, { agentThreadId, agentPath }: SubagentActivity) => {
    const subagent: Subagent = {
      started: {
        _tag: "SubagentStarted",
        id: SubagentId.make(agentThreadId),
        title: titleOf(agentPath),
        ...starterOf(parentId),
      },
      running: false,
      report: "",
    };
    subagents.set(agentThreadId, subagent);
    return subagent;
  };

  const onActivity = (parentId: string, activity: SubagentActivity) => {
    if (!owns(parentId) || activity.agentThreadId === mainThreadId) return;
    const subagent = subagents.get(activity.agentThreadId) ?? register(parentId, activity);
    if (subagent.turn) return;
    const turnId = unclaimedTurnIds.get(activity.agentThreadId);
    if (turnId) return begin(subagent, Promise.resolve(turnId));
    if (turnId === null || activity.kind !== "started") return;
    subagent.firstTurnId = Promise.withResolvers();
    begin(subagent, subagent.firstTurnId.promise);
  };

  const onTurnStarted = (subagent: Subagent, turnId: string) => {
    if (!subagent.firstTurnId) return begin(subagent, Promise.resolve(turnId));
    subagent.firstTurnId.resolve(turnId);
    subagent.firstTurnId = undefined;
  };

  const onTurnCompleted = (subagent: Subagent, turnStatus: string) => {
    subagent.running = false;
    const { started, report } = subagent;
    const status = OUTCOMES[turnStatus] ?? "failed";
    offer({ _tag: "SubagentFinished", id: started.id, status, ...(status === "done" ? { report } : {}) });
  };

  const onServerStopped = (message: string) => {
    for (const subagent of subagents.values()) {
      subagent.running = false;
      subagent.firstTurnId?.reject(new Error(message));
    }
  };

  const close = server.listen(({ method, params }: Notification) => {
    if (method === "fault") {
      if (params.threadId === undefined) onServerStopped(params.message);
      return;
    }
    if (method === "item/started" && params.item.type === "subAgentActivity") {
      return onActivity(params.threadId, params.item);
    }
    const subagent = subagents.get(params.threadId);
    if (!subagent) {
      if (method === "turn/started") unclaimedTurnIds.set(params.threadId, params.turn.id);
      if (method === "turn/completed") unclaimedTurnIds.set(params.threadId, null);
      return;
    }
    if (method === "turn/started") return onTurnStarted(subagent, params.turn.id);
    if (method === "item/completed" && params.item.type === "agentMessage") {
      subagent.report = params.item.text;
    }
    if (method === "turn/completed") onTurnCompleted(subagent, params.turn.status);
  });

  return {
    owns,
    stepOf: (threadId: string, id: string): StartedStep | undefined =>
      owns(threadId) ? { id, ...starterOf(threadId) } : undefined,
    areRunning: () => [...subagents.values()].some(({ running }) => running),
    stop: async () => {
      const stopped = new Set<FollowedTurn>();
      for (;;) {
        const stopping = [...subagents].flatMap(([threadId, { turn }]) => {
          if (!turn || stopped.has(turn)) return [];
          stopped.add(turn);
          return [stopTurn(server, threadId, turn)];
        });
        if (stopping.length === 0) return;
        await Promise.all(stopping);
      }
    },
    close,
  };
};

export type Subagents = ReturnType<typeof trackSubagents>;
