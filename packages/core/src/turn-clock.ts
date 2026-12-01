import {
  type Approval,
  type Draft,
  type DraftChange,
  isSubagentRunning,
  isToolUnfinished,
  type MessagePart,
  type ToolPart,
  type TurnTiming,
} from "@starlight/contracts";

const isWaitingForUser = (
  parts: ReadonlyArray<MessagePart>,
  approvals: ReadonlyArray<Approval>,
  active: ReadonlySet<ToolPart>,
) => {
  if (approvals.length === 0) return false;
  const subagents = parts.filter(isSubagentRunning);
  const delegating = new Set(subagents.map(({ startedBy }) => startedBy));
  const asking = new Set(approvals.map(({ step }) => step?.startedBy));
  const working = new Set([...active].map(({ startedBy }) => startedBy));
  return [undefined, ...subagents.map(({ id }) => id)].every(
    (agent) => !working.has(agent) && (delegating.has(agent) || asking.has(agent)),
  );
};

export const makeTurnClock = (startedAt: number) => {
  const begun = new Set<string>();
  let waitedMs = 0;
  let waitingSince: number | null = null;

  const setWaiting = (waiting: boolean, now: number) => {
    if (waitingSince !== null) waitedMs += now - waitingSince;
    waitingSince = waiting ? now : null;
  };

  return {
    beginTool: (id: string) => void begun.add(id),
    update: (
      { parts, thinkingSince }: Draft,
      approvals: ReadonlyArray<Approval>,
      now: number,
    ): ReadonlyArray<DraftChange> => {
      const asking = new Set(approvals.map(({ step }) => step?.id));
      const tools = parts.filter(isToolUnfinished);
      const active = new Set(tools.filter(({ id }) => begun.has(id) && !asking.has(id)));
      setWaiting(thinkingSince === null && isWaitingForUser(parts, approvals, active), now);
      return tools
        .filter((tool) => active.has(tool) !== (tool.runningSince !== undefined))
        .map((tool) => ({ _tag: active.has(tool) ? "ToolRunning" : "ToolPaused", id: tool.id, at: now }));
    },
    stop: (now: number): TurnTiming => {
      setWaiting(false, now);
      return { workedMs: now - startedAt - waitedMs, waitedMs };
    },
  };
};

export type TurnClock = ReturnType<typeof makeTurnClock>;
