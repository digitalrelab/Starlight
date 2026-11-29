import { Effect, RcMap, Semaphore } from "effect";

export const makeLocks = <K>() =>
  Effect.map(
    RcMap.make({ lookup: (_key: K) => Semaphore.make(1) }),
    (locks) =>
      <A, E, R>(key: K, effect: Effect.Effect<A, E, R>) =>
        Effect.scoped(Effect.flatMap(RcMap.get(locks, key), (lock) => lock.withPermit(effect))),
  );
