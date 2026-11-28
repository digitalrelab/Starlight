import { Effect, Schedule } from "effect";

const RESTART_DELAY = Schedule.min([Schedule.exponential("1 second"), Schedule.spaced("5 minutes")]);

export const keepRunning = <E, R>(name: string, task: (restarted: boolean) => Effect.Effect<void, E, R>) => {
  let restarted = false;
  return Effect.suspend(() => task(restarted)).pipe(
    Effect.tapCause((cause) => {
      restarted = true;
      return Effect.logWarning(`${name} failed and will restart`, cause);
    }),
    Effect.sandbox,
    Effect.retry(RESTART_DELAY),
  );
};
