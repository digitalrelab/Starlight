import { defineStored, oneOf } from "#renderer/lib/storage.ts";

export const DELIVERIES = ["queue", "steer"] as const;

export type Delivery = (typeof DELIVERIES)[number];

export const DELIVERY_LABELS: Readonly<Record<Delivery, string>> = { queue: "Queue", steer: "Steer" };

export const enterDelivery = defineStored("enter-delivery", oneOf(DELIVERIES), "queue");
