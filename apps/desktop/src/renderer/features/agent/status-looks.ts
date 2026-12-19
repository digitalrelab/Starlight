import { AlertTriangleIcon, ChatQuestionIcon, HandIcon, PauseCircleIcon, XIcon } from "@starlight/icons";
import type { StatusTone } from "@starlight/ui";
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

export const FAILED = { icon: AlertTriangleIcon, color: "text-danger" };

export const FAILED_STEP = { ...FAILED, icon: XIcon };

interface StatusLook extends Partial<Look> {
  readonly label: string;
  readonly tone: StatusTone;
}

export const CHAT_STATUS_LOOKS = {
  waiting: { ...WAITING, label: "Needs OK", tone: "warning" },
  asking: { ...ASKING, label: "Has a question", tone: "warning" },
  replying: { ...WORKING, label: "Working", tone: "neutral" },
  failed: { ...FAILED, label: "Reply failed", tone: "danger" },
  interrupted: { icon: PauseCircleIcon, color: "text-warning", label: "Interrupted", tone: "warning" },
  unread: { label: "Unread", tone: "brand" },
} as const satisfies Record<ActiveStatus, StatusLook>;

export type StatusNotice = Extract<
  (typeof CHAT_STATUS_LOOKS)[ActiveStatus],
  { readonly tone: "warning" | "danger" }
>;

export const noticeOf = (status: ActiveStatus | undefined): StatusNotice | undefined => {
  const look = status && CHAT_STATUS_LOOKS[status];
  return look?.tone === "warning" || look?.tone === "danger" ? look : undefined;
};
