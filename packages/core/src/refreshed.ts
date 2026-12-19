import { Duration, Effect, PubSub, Stream } from "effect";
import { keepRunning } from "./keep-running.ts";

const MIN_REST = Duration.millis(500);

export const refreshed = <A, E, R, E2, R2>(
  triggers: Stream.Stream<unknown, E, R>,
  load: Effect.Effect<A, E2, R2>,
  minRest = MIN_REST,
) =>
  triggers.pipe(
    Stream.buffer({ capacity: 1, strategy: "sliding" }),
    Stream.flatMap(() =>
      Stream.unwrap(
        Effect.map(Effect.timed(load), ([took, loaded]) =>
          Stream.concat(
            Stream.make(loaded),
            Stream.fromEffectDrain(Effect.sleep(Duration.max(took, minRest))),
          ),
        ),
      ),
    ),
  );

export const shareLatest = <A, E>(name: string, updates: Stream.Stream<A, E>) =>
  Effect.gen(function* () {
    const feed = yield* PubSub.sliding<A>({ capacity: 1, replay: 1 });
    yield* updates.pipe(
      Stream.changes,
      Stream.runForEach((value) => PubSub.publish(feed, value)),
      keepRunning(name),
      Effect.forkScoped,
    );
    return Stream.fromPubSub(feed);
  });
