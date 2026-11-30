import { Duration, Effect, Stream } from "effect";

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
