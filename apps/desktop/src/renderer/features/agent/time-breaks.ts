import { type ChatMessage, isUpdate } from "@starlight/client";
import { daysFrom } from "#renderer/lib/days.ts";
import { HOUR_MS } from "#renderer/lib/format.ts";

export const startOf = (message: ChatMessage) =>
  message.startedAt ?? (message.role === "user" || isUpdate(message) ? message.createdAt : undefined);

export const isAfterBreak = (startedAt: number, previous: ChatMessage | undefined) => {
  if (!previous) return true;
  const gap = startedAt - previous.createdAt;
  return gap >= HOUR_MS || (gap > 0 && daysFrom(startedAt, 0) !== daysFrom(previous.createdAt, 0));
};
