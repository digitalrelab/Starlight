import type { ChatId, LiveCard, LiveCardContent } from "@starlight/contracts";
import { Clock, Context, Duration, Effect, FiberMap, Layer, Option, PubSub, Stream } from "effect";
import { keepRunning } from "./keep-running.ts";
import type { LiveCardTarget } from "./live-card-target.ts";
import {
  type ChatLiveCard,
  IdGenerator,
  LiveCardReader,
  LiveCardStore,
  type LiveCardUpdate,
} from "./ports.ts";

const PACES = [
  { until: Duration.toMillis("10 minutes"), every: "10 seconds" },
  { until: Duration.toMillis("1 hour"), every: "30 seconds" },
  { until: Duration.toMillis("1 day"), every: "5 minutes" },
] as const;

const STOPPED = "Starlight stopped checking after a day.";

const isSettled = (content: LiveCardContent) => {
  switch (content._tag) {
    case "Checks":
      return ["passed", "failed", "cancelled"].includes(content.status);
  }
};

const read = (content: LiveCardContent): LiveCardUpdate => ({
  content,
  problem: null,
  followed: !isSettled(content),
});

export class LiveCards extends Context.Service<
  LiveCards,
  {
    readonly list: (chatId: ChatId) => Effect.Effect<ReadonlyArray<LiveCard>>;
    readonly add: (chatId: ChatId, target: LiveCardTarget) => Effect.Effect<LiveCard, Error>;
    readonly refresh: (chatId: ChatId, cardId: string) => Effect.Effect<void>;
    readonly changes: Stream.Stream<ChatLiveCard>;
  }
>()("@starlight/core/LiveCards") {
  static readonly layer = Layer.effect(LiveCards)(
    Effect.gen(function* () {
      const store = yield* LiveCardStore;
      const reader = yield* LiveCardReader;
      const ids = yield* IdGenerator;
      const changes = yield* PubSub.unbounded<ChatLiveCard>();
      const followers = yield* FiberMap.make<string>();

      const update = (target: LiveCardTarget, change: LiveCardUpdate) =>
        Effect.flatMap(store.update(target, change), (changed) => PubSub.publishAll(changes, changed));

      const check = (target: LiveCardTarget) =>
        reader.read(target).pipe(
          Effect.map(read),
          Effect.catch(({ message }) =>
            Effect.succeed<LiveCardUpdate>({ content: null, problem: message, followed: true }),
          ),
          Effect.flatMap((change) => update(target, change)),
        );

      const follow = Effect.fnUntraced(function* (target: LiveCardTarget) {
        const start = yield* Clock.currentTimeMillis;
        while (yield* store.isFollowed(target)) {
          const elapsed = (yield* Clock.currentTimeMillis) - start;
          const pace = PACES.find(({ until }) => elapsed < until);
          if (!pace) {
            yield* update(target, { content: null, problem: STOPPED, followed: false });
            return;
          }
          yield* Effect.sleep(pace.every);
          yield* check(target);
        }
      });

      const run = (target: LiveCardTarget, task: Effect.Effect<void>) =>
        FiberMap.run(followers, JSON.stringify(target), keepRunning("Following a live card")(task));

      const resume = (target: LiveCardTarget) => run(target, Effect.andThen(check(target), follow(target)));

      yield* Effect.forEach(yield* store.followed, resume, { discard: true });

      return LiveCards.of({
        list: store.list,
        add: Effect.fn("LiveCards.add")(function* (chatId, target) {
          const content = yield* reader.read(target);
          const card = yield* store.add({ id: yield* ids.next, chatId, target, content });
          yield* PubSub.publish(changes, { chatId, card });
          yield* update(target, read(content));
          yield* run(target, follow(target));
          return card;
        }),
        refresh: Effect.fn("LiveCards.refresh")(function* (chatId, cardId) {
          const target = yield* store.findTarget(chatId, cardId);
          if (Option.isSome(target)) yield* resume(target.value);
        }),
        changes: Stream.fromPubSub(changes),
      });
    }),
  );
}
