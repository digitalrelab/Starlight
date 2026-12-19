import { CheckIcon, ChevronDownIcon, StopCircleIcon } from "@starlight/icons";
import { use } from "react";
import type { Look } from "#renderer/features/agent/look-icon.tsx";
import { PendingApprovals } from "#renderer/features/agent/pending-approvals.ts";
import {
  FAILED_STEP,
  INTERRUPTED,
  STATUS_LABELS,
  WAITING,
  WORKING,
} from "#renderer/features/agent/status-looks.ts";
import type { Subagent } from "./subagents.ts";

export type SubagentStatus = Subagent["status"] | "waiting" | "background";

interface StatusLook extends Look {
  readonly label: string;
}

export const STATUS_LOOKS: Readonly<Record<SubagentStatus, StatusLook>> = {
  running: { ...WORKING, label: STATUS_LABELS.replying },
  waiting: { ...WAITING, label: STATUS_LABELS.waiting },
  background: { ...WORKING, label: "In background" },
  done: { icon: CheckIcon, label: "Finished" },
  failed: { ...FAILED_STEP, label: "Failed" },
  stopped: { icon: StopCircleIcon, label: "Stopped" },
  interrupted: { icon: INTERRUPTED.icon, label: STATUS_LABELS.interrupted },
  continued: { icon: ChevronDownIcon, label: "Continued below" },
};

export const useStatusOf = () => {
  const approvals = use(PendingApprovals);
  return ({ id, status, inBackground }: Subagent): SubagentStatus => {
    if (status !== "running") return status;
    if (approvals.some(({ step }) => step?.startedBy === id)) return "waiting";
    return inBackground ? "background" : status;
  };
};

export const useCountOf = (subagents: ReadonlyArray<Subagent>) => {
  const statuses = subagents.map(useStatusOf());
  return (status: SubagentStatus) => statuses.filter((each) => each === status).length;
};
