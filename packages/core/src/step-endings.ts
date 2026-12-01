import type { ChatId, StartedStep } from "@starlight/contracts";
import { Context, Effect, Layer, type Scope } from "effect";

export type StepEnding = "declined" | "blocked" | "stopped";

export class StepEndings extends Context.Service<
  StepEndings,
  {
    readonly track: (chatId: ChatId) => Effect.Effect<ReadonlyMap<string, StepEnding>, never, Scope.Scope>;
    readonly record: (chatId: ChatId, step: StartedStep | null, ending: StepEnding) => Effect.Effect<void>;
  }
>()("@starlight/core/StepEndings") {
  static readonly layer = Layer.effect(StepEndings)(
    Effect.sync(() => {
      const tracked = new Map<ChatId, Map<string, StepEnding>>();

      return StepEndings.of({
        track: (chatId) =>
          Effect.acquireRelease(
            Effect.sync(() => {
              const endings = new Map<string, StepEnding>();
              tracked.set(chatId, endings);
              return endings;
            }),
            () => Effect.sync(() => void tracked.delete(chatId)),
          ),
        record: (chatId, step, ending) =>
          Effect.sync(() => {
            if (step) tracked.get(chatId)?.set(step.id, ending);
          }),
      });
    }),
  );
}
