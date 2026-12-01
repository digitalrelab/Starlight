import { Alert02Icon, Cancel01Icon, HandIcon, PauseCircleIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { ActiveStatus } from "./chat-status.ts";
import type { StepLook } from "./step-line.tsx";

const RING = { cx: 12, cy: 12, r: 7.875, stroke: "currentColor", strokeWidth: 2.25 };

const SPINNER: StepLook["icon"] = [
  ["circle", { ...RING, key: "track", opacity: 0.25 }],
  ["circle", { ...RING, key: "arc", pathLength: 4, strokeDasharray: "1 3" }],
];

export const WORKING = { icon: SPINNER, color: "text-subtle", spins: true };

export const WAITING = { icon: HandIcon, color: "text-warning" };

export const INTERRUPTED = { icon: PauseCircleIcon, color: "text-warning" };

export const FAILED = { icon: Alert02Icon, color: "text-danger" };

export const FAILED_STEP = { ...FAILED, icon: Cancel01Icon };

export const STATUS_LABELS: Record<ActiveStatus, string> = {
  waiting: "Needs your OK",
  replying: "Working",
  failed: "Reply failed",
  interrupted: "Interrupted",
  unread: "Unread",
};

interface StatusNotice {
  readonly tone: "warning" | "danger";
  readonly color: string;
  readonly label: string;
}

export const STATUS_NOTICES: Partial<Record<ActiveStatus, StatusNotice>> = {
  waiting: { tone: "warning", color: WAITING.color, label: STATUS_LABELS.waiting },
  failed: { tone: "danger", color: FAILED.color, label: STATUS_LABELS.failed },
  interrupted: { tone: "warning", color: INTERRUPTED.color, label: STATUS_LABELS.interrupted },
};
