import { Duration, Effect, Schedule } from "effect";

const RESET_AFTER = Duration.toMillis("10 minutes");

const RESTART_DELAY = Schedule.min([Schedule.exponential("1 second"), Schedule.spaced("5 minutes")]).pipe(
  Schedule.while(({ elapsedSincePrevious }) => elapsedSincePrevious < RESET_AFTER),
);

export const keepRunning =
  (name: string) =>
  <A, E, R>(task: Effect.Effect<A, E, R>) =>
    task.pipe(
      Effect.tapCause((cause) => Effect.logWarning(`${name} failed and will restart`, cause)),
      Effect.sandbox,
      Effect.retry(RESTART_DELAY),
      Effect.eventually,
    );
