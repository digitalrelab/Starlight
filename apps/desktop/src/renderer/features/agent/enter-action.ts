import { defineStored, oneOf } from "#renderer/lib/storage.ts";

export const ENTER_ACTIONS = ["queue", "steer"] as const;

export type EnterAction = (typeof ENTER_ACTIONS)[number];

export const ENTER_LABELS: Readonly<Record<EnterAction, string>> = { queue: "Queue", steer: "Send now" };

export const enterAction = defineStored("enter-action", oneOf(ENTER_ACTIONS), "queue");
