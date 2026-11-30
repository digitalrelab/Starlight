import { defineStored, oneOf } from "#renderer/lib/storage.ts";

export const DELIVERIES = ["queue", "steer"] as const;

type Delivery = (typeof DELIVERIES)[number];

export const DELIVERY_LABELS: Readonly<Record<Delivery, string>> = {
  queue: "Send after reply",
  steer: "Send now",
};

export const COMMAND_ENTER_HINTS: Readonly<Record<Delivery, string>> = {
  queue: "Press ⌘Enter to send now instead",
  steer: "Press ⌘Enter to send after the reply instead",
};

export const enterDelivery = defineStored("enter-delivery", oneOf(DELIVERIES), "queue");
