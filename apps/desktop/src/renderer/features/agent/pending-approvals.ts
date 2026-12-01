import { type Approval, isToolUnfinished } from "@starlight/client";
import { createContext, use } from "react";
import type { Step } from "./step.ts";

export const PendingApprovals = createContext<ReadonlyArray<Approval>>([]);

export const useIsWaiting = () => {
  const approvals = use(PendingApprovals);
  return (step: Step) =>
    isToolUnfinished(step) && approvals.some((approval) => approval.step?.id === step.id);
};
