import type { ChatId, MessageSuggestion } from "@starlight/contracts";
import { Context, Effect, FiberMap, Layer, Option, PubSub, Stream, SynchronizedRef } from "effect";
import { collapseWhitespace } from "./collapse-whitespace.ts";
import { AuditLog, CurrentActor, MessageSuggestionsStore } from "./ports.ts";
import { isStarlightUpdate } from "./starlight-update.ts";

const HAS_WORDS = /[\p{L}\p{N}]/u;

const isUsable = (text: string) => HAS_WORDS.test(text) && !isStarlightUpdate(text);

export class MessageSuggestions extends Context.Service<
  MessageSuggestions,
  {
    readonly enabled: Effect.Effect<boolean>;
    readonly setEnabled: (enabled: boolean) => Effect.Effect<void, never, CurrentActor>;
    readonly latest: (chatId: ChatId) => MessageSuggestion | null;
    readonly request: (
      chatId: ChatId,
      replyId: string,
      suggest: Effect.Effect<Option.Option<string>, Error>,
    ) => Effect.Effect<void>;
    readonly forget: (chatId: ChatId) => Effect.Effect<void>;
    readonly changes: Stream.Stream<ChatId>;
  }
>()("@starlight/core/MessageSuggestions") {
  static readonly layer = Layer.effect(MessageSuggestions)(
    Effect.gen(function* () {
      const store = yield* MessageSuggestionsStore;
      const audit = yield* AuditLog;
      const enabled = yield* SynchronizedRef.make(Option.getOrElse(yield* store.load, () => true));
      const changes = yield* PubSub.unbounded<ChatId>();
      const requests = yield* FiberMap.make<ChatId>();
      const latest = new Map<ChatId, MessageSuggestion>();

      return MessageSuggestions.of({
        enabled: SynchronizedRef.get(enabled),
        setEnabled: Effect.fn("MessageSuggestions.setEnabled")(function* (next) {
          yield* SynchronizedRef.updateEffect(enabled, () => Effect.as(store.save(next), next));
          if (!next) {
            yield* FiberMap.clear(requests);
            const chatIds = [...latest.keys()];
            latest.clear();
            yield* PubSub.publishAll(changes, chatIds);
          }
          yield* audit.record({
            actor: yield* CurrentActor,
            action: "SetMessageSuggestionsEnabled",
            target: String(next),
          });
        }, Effect.uninterruptible),
        latest: (chatId) => latest.get(chatId) ?? null,
        request: Effect.fnUntraced(function* (chatId, replyId, suggest) {
          if (!(yield* SynchronizedRef.get(enabled))) return;
          const keep = Effect.flatMap(suggest, (suggested) => {
            const text = collapseWhitespace(Option.getOrElse(suggested, () => ""));
            if (!isUsable(text)) return Effect.void;
            latest.set(chatId, { replyId, text });
            return PubSub.publish(changes, chatId);
          });
          yield* FiberMap.run(requests, chatId, Effect.ignoreCause(keep, { log: true }));
        }),
        forget: (chatId) =>
          Effect.andThen(
            FiberMap.remove(requests, chatId),
            Effect.sync(() => void latest.delete(chatId)),
          ),
        changes: Stream.fromPubSub(changes),
      });
    }),
  );
}
