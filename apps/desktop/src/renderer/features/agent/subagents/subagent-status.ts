import {
  ArrowDown01Icon,
  RadioButtonIcon,
  StopCircleIcon,
  Tick02Icon,
} from "@hugeicons-pro/core-stroke-rounded";
import { use } from "react";
import { PendingApprovals } from "#renderer/features/agent/pending-approvals.ts";
import { FAILED_STEP, INTERRUPTED, WAITING } from "#renderer/features/agent/status-looks.ts";
import type { StepLook } from "#renderer/features/agent/step-line.tsx";
import type { Subagent } from "./subagents.ts";

type SubagentStatus = Subagent["status"] | "waiting";

interface StatusLook extends StepLook {
  readonly label: string;
}

export const STATUS_LOOKS: Readonly<Record<SubagentStatus, StatusLook>> = {
  running: { icon: RadioButtonIcon, label: "Working" },
  waiting: { ...WAITING, label: "Needs your OK" },
  done: { icon: Tick02Icon, label: "Finished" },
  failed: { ...FAILED_STEP, label: "Failed" },
  stopped: { icon: StopCircleIcon, label: "Stopped" },
  interrupted: { icon: INTERRUPTED.icon, label: "Interrupted" },
  continued: { icon: ArrowDown01Icon, label: "Continued below" },
};

export const useStatusOf = () => {
  const approvals = use(PendingApprovals);
  return ({ id, status }: Subagent): SubagentStatus =>
    status === "running" && approvals.some(({ step }) => step?.startedBy === id) ? "waiting" : status;
};

export const useCountOf = (subagents: ReadonlyArray<Subagent>) => {
  const statuses = subagents.map(useStatusOf());
  return (status: SubagentStatus) => statuses.filter((each) => each === status).length;
};

export const needsOk = (count: number) => (count === 1 ? "needs your OK" : "need your OK");
