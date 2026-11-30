import { Alert02Icon, HandIcon, PauseCircleIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { ActiveStatus } from "./chat-status.ts";

export const WAITING = { icon: HandIcon, color: "text-warning" };

export const INTERRUPTED = { icon: PauseCircleIcon, color: "text-warning" };

export const FAILED = { icon: Alert02Icon, color: "text-danger" };

export const STATUS_LABELS: Record<ActiveStatus, string> = {
  waiting: "Needs your OK",
  replying: "Replying",
  failed: "Reply failed",
  interrupted: "Interrupted",
  unread: "Unread",
};
