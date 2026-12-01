import { Effect, PubSub } from "effect";

export const makeCancellation = Effect.map(PubSub.unbounded<void>(), (requests) => ({
  cancelled: Effect.scoped(Effect.flatMap(PubSub.subscribe(requests), PubSub.take)),
  cancel: Effect.asVoid(PubSub.publish(requests, undefined)),
}));
