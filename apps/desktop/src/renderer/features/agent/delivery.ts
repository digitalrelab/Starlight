import { withMod } from "@starlight/keyboard";
import { defineStored, oneOf } from "#renderer/lib/storage.ts";

const DELIVERIES = ["queue", "steer"] as const;

type Delivery = (typeof DELIVERIES)[number];

export const DELIVERY_LABELS: Readonly<Record<Delivery, string>> = { queue: "Queue", steer: "Steer" };

export const DELIVERY_DESCRIPTIONS: Readonly<Record<Delivery, string>> = {
  queue: `Wait for the reply to end, or press ${withMod("Enter")} to steer it`,
  steer: `Steer the current reply, or press ${withMod("Enter")} to queue`,
};

export const enterDelivery = defineStored("enter-delivery", oneOf(DELIVERIES), "queue");
