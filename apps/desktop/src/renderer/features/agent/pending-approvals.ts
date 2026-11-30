import type { Approval } from "@starlight/client";
import { createContext, use } from "react";
import { isRunning, type Step } from "./step.ts";

export const PendingApprovals = createContext<ReadonlyArray<Approval>>([]);

export const useIsWaiting = () => {
  const approvals = use(PendingApprovals);
  return (step: Step) => isRunning(step) && approvals.some((approval) => approval.step?.id === step.id);
};
