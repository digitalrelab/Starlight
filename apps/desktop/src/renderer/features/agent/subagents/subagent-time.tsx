import { Duration } from "#renderer/features/agent/step-time.tsx";
import { Elapsed } from "#renderer/lib/elapsed.tsx";
import { formatDuration } from "#renderer/lib/format.ts";
import type { Subagent } from "./subagents.ts";

interface Props {
  readonly subagent: Subagent;
  readonly className?: string;
}

export const SubagentTime = ({ subagent: { startedAt, endedAt }, className }: Props) => (
  <Duration className={className}>
    {endedAt === undefined ? <Elapsed since={startedAt} /> : formatDuration(endedAt - startedAt)}
  </Duration>
);
