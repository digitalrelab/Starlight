import { Elapsed } from "#renderer/lib/elapsed.tsx";
import { formatDuration } from "#renderer/lib/format.ts";
import type { Subagent } from "./subagents.ts";

export const SubagentTime = ({ startedAt, endedAt }: Pick<Subagent, "startedAt" | "endedAt">) =>
  endedAt === undefined ? <Elapsed since={startedAt} /> : formatDuration(endedAt - startedAt);
