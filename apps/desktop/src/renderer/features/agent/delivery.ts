import { defineStored, oneOf } from "#renderer/lib/storage.ts";

const DELIVERIES = ["queue", "steer"] as const;

type Delivery = (typeof DELIVERIES)[number];

export const DELIVERY_LABELS: Readonly<Record<Delivery, string>> = { queue: "Queue", steer: "Steer" };

export const DELIVERY_DESCRIPTIONS: Readonly<Record<Delivery, string>> = {
  queue: "New messages wait until the reply ends. Press ⌘Enter to steer instead.",
  steer: "New messages steer the current reply. Press ⌘Enter to queue instead.",
};

export const enterDelivery = defineStored("enter-delivery", oneOf(DELIVERIES), "queue");
