import { AlertTriangleIcon, ChatQuestionIcon, HandIcon, PauseCircleIcon, XIcon } from "@starlight/icons";
import type { ActiveStatus } from "./chat-status.ts";
import type { Look } from "./look-icon.tsx";

const RING = { cx: 12, cy: 12, r: 7.875, stroke: "currentColor", strokeWidth: 2.25 };

const SPINNER: Look["icon"] = [
  ["circle", { ...RING, key: "track", opacity: 0.25 }],
  ["circle", { ...RING, key: "arc", pathLength: 4, strokeDasharray: "1 3" }],
];

export const WORKING = { icon: SPINNER, color: "text-subtle", spins: true };

export const WAITING = { icon: HandIcon, color: "text-warning" };

export const ASKING = { ...WAITING, icon: ChatQuestionIcon };

export const INTERRUPTED = { icon: PauseCircleIcon, color: "text-warning" };

export const FAILED = { icon: AlertTriangleIcon, color: "text-danger" };

export const FAILED_STEP = { ...FAILED, icon: XIcon };

export const STATUS_LABELS: Record<ActiveStatus, string> = {
  waiting: "Needs your OK",
  asking: "Has a question",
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
  asking: { tone: "warning", color: ASKING.color, label: STATUS_LABELS.asking },
  failed: { tone: "danger", color: FAILED.color, label: STATUS_LABELS.failed },
  interrupted: { tone: "warning", color: INTERRUPTED.color, label: STATUS_LABELS.interrupted },
};
