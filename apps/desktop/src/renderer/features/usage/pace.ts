import type { UsageWindow } from "@starlight/client";
import { clamp } from "@starlight/ui";

export type UsageTone = "neutral" | "warning" | "danger";

export interface Pace {
  readonly used: number;
  readonly tone: UsageTone;
  readonly even: number | null;
  readonly resetsIn: number | null;
  readonly runsOutIn: number | null;
}

export const FULL_PERCENT = 100;
const DANGER_PERCENT = 90;

export const isNearLimit = ({ usedPercent, resetsAt }: UsageWindow, now: number) =>
  usedPercent >= DANGER_PERCENT && (resetsAt === null || resetsAt > now);

export const paceOf = ({ usedPercent, resetsAt, durationMs }: UsageWindow, now: number): Pace => {
  const resetsIn = resetsAt === null ? null : Math.max(resetsAt - now, 0);
  const elapsedMs =
    resetsIn === null || durationMs === null ? null : clamp(durationMs - resetsIn, 0, durationMs);
  const projected =
    elapsedMs && usedPercent > 0 && usedPercent < FULL_PERCENT
      ? ((FULL_PERCENT - usedPercent) * elapsedMs) / usedPercent
      : null;
  const runsOutIn = projected !== null && resetsIn !== null && projected < resetsIn ? projected : null;
  return {
    used: clamp(usedPercent, 0, FULL_PERCENT),
    tone: usedPercent >= DANGER_PERCENT ? "danger" : runsOutIn !== null ? "warning" : "neutral",
    even: elapsedMs === null || !durationMs ? null : (elapsedMs / durationMs) * FULL_PERCENT,
    resetsIn,
    runsOutIn,
  };
};
