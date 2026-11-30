import type { AgentProcess } from "@starlight/client";
import { formatSpan, MINUTE_MS } from "#renderer/lib/format.ts";
import { useNow } from "#renderer/lib/use-now.ts";

const Uptime = ({ since }: { readonly since: number }) => formatSpan(useNow(MINUTE_MS) - since);

export const ProcessDetail = ({ process }: { readonly process: AgentProcess }) => {
  const { kind, status, startedAt } = process;
  if (status._tag === "Stopping") return "Stopping…";
  if (kind === "task") return <Uptime since={startedAt} />;
  if (status._tag === "Failed") return "Crashed";
  if (status._tag !== "Running") return null;
  if (status.ports.length === 0) return "Running";
  return `localhost:${status.ports.join(", ")}`;
};
