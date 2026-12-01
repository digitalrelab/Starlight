import { type Approval, isSubagentRunning, type MessagePart, type TurnTiming } from "@starlight/contracts";

export const isWaitingForUser = (
  parts: ReadonlyArray<MessagePart>,
  approvals: ReadonlyArray<Approval>,
): boolean => {
  if (approvals.length === 0) return false;
  const subagents = parts.filter(isSubagentRunning);
  const delegating = new Set(subagents.map(({ startedBy }) => startedBy));
  const asking = new Set(approvals.map(({ step }) => step?.startedBy));
  return [undefined, ...subagents.map(({ id }) => id)].every(
    (agent) => delegating.has(agent) || asking.has(agent),
  );
};

export const makeTurnClock = (startedAt: number) => {
  let waitedMs = 0;
  let waitingSince: number | null = null;

  const setWaiting = (waiting: boolean, now: number) => {
    if (waitingSince !== null) waitedMs += now - waitingSince;
    waitingSince = waiting ? now : null;
  };

  return {
    setWaiting,
    stop: (now: number): TurnTiming => {
      setWaiting(false, now);
      return { workedMs: now - startedAt - waitedMs, waitedMs };
    },
  };
};

export type TurnClock = ReturnType<typeof makeTurnClock>;
