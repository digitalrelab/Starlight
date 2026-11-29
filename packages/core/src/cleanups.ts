import { Context, Duration, Effect, FiberMap, Layer, Queue, Stream } from "effect";
import { keepRunning } from "./keep-running.ts";
import { makeKeyedLimit } from "./keyed-limit.ts";
import { type Cleanup, CleanupStore } from "./ports.ts";

const RETRY_INTERVAL = Duration.minutes(15);
const TIMEOUT = Duration.minutes(1);
const CONCURRENCY_PER_KIND = 8;

type Remove = (target: string) => Effect.Effect<void, unknown>;

export class Cleanups extends Context.Service<
  Cleanups,
  {
    readonly handle: (kind: string, remove: Remove) => Effect.Effect<void>;
    readonly start: Effect.Effect<void>;
  }
>()("@starlight/core/Cleanups") {
  static readonly layer = Layer.effect(Cleanups)(
    Effect.gen(function* () {
      const store = yield* CleanupStore;
      const handlers = new Map<string, Remove>();
      const requests = yield* Queue.sliding<void>(1);
      const running = yield* FiberMap.make<Cleanup>();
      const limited = yield* makeKeyedLimit<string>(CONCURRENCY_PER_KIND);
      const start = Effect.asVoid(Queue.offer(requests, undefined));

      const run = (cleanup: Cleanup) => {
        const remove = handlers.get(cleanup.kind);
        if (!remove) return Effect.void;
        return FiberMap.run(running, cleanup, { onlyIfMissing: true })(
          Effect.suspend(() => remove(cleanup.target)).pipe(
            Effect.timeout(TIMEOUT),
            (removing) => limited(cleanup.kind, removing),
            Effect.andThen(store.remove(cleanup)),
            Effect.ignoreCause({ log: true }),
          ),
        );
      };

      yield* Stream.tick(RETRY_INTERVAL).pipe(
        Stream.merge(Stream.fromQueue(requests)),
        Stream.runForEach(() =>
          Effect.flatMap(store.list, (cleanups) => Effect.forEach(cleanups, run, { discard: true })),
        ),
        keepRunning("Cleaning up"),
        Effect.forkScoped,
      );

      return Cleanups.of({
        handle: (kind, remove) =>
          Effect.suspend(() => {
            handlers.set(kind, remove);
            return start;
          }),
        start,
      });
    }),
  );
}
