import { Effect, RcMap, Semaphore } from "effect";

export const makeExclusively = <Key>() =>
  Effect.map(
    RcMap.make({ lookup: (_key: Key) => Semaphore.make(1) }),
    (locks) =>
      <A, E, R>(key: Key, effect: Effect.Effect<A, E, R>) =>
        Effect.scoped(Effect.flatMap(RcMap.get(locks, key), (lock) => lock.withPermit(effect))),
  );
