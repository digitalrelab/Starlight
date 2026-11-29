import { Effect, Layer, Stream } from "effect";
import { Approvals } from "./agent-access/approvals.ts";
import { keepRunning } from "./keep-running.ts";
import { AppBadge } from "./ports.ts";

export const AppBadgeUpdaterLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const approvals = yield* Approvals;
    const badge = yield* AppBadge;
    yield* approvals.waitingChatCount.pipe(
      Stream.runForEach(badge.show),
      keepRunning("Updating the app badge"),
      Effect.forkScoped,
    );
  }),
);
