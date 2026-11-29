import { Effect, RcMap, Semaphore } from "effect";

export const makeKeyedLimit = <Key>(permits: number) =>
  Effect.map(
    RcMap.make({ lookup: (_key: Key) => Semaphore.make(permits) }),
    (limits) =>
      <A, E, R>(key: Key, effect: Effect.Effect<A, E, R>) =>
        Effect.scoped(Effect.flatMap(RcMap.get(limits, key), (limit) => limit.withPermit(effect))),
  );
