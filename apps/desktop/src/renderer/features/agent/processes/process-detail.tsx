import type { AgentProcess } from "@starlight/client";
import { Elapsed } from "#renderer/lib/elapsed.tsx";

export const ProcessDetail = ({ process }: { readonly process: AgentProcess }) => {
  const { kind, status, startedAt } = process;
  if (status._tag === "Stopping") return "Stopping…";
  if (kind === "task") return <Elapsed since={startedAt} />;
  if (status._tag === "Failed") return "Crashed";
  if (status._tag !== "Running") return null;
  if (status.ports.length === 0) return "Running";
  return `localhost:${status.ports.join(", ")}`;
};
