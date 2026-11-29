import type { AgentProviderId, ChatId } from "@starlight/contracts";
import { Duration, Effect, Exit, FiberMap, Layer, Option, Stream } from "effect";
import { Chats } from "./chats.ts";
import { keepRunning } from "./keep-running.ts";
import { makeKeyedLimit } from "./keyed-limit.ts";
import { AgentProviderDrivers, ChatImageStore, type DeletedChat, DeletedChatStore } from "./ports.ts";

const RETRY_INTERVAL = Duration.minutes(15);
const SESSION_TIMEOUT = Duration.minutes(1);
const SESSIONS_PER_PROVIDER = 8;

export const ChatCleanerLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const chats = yield* Chats;
    const deleted = yield* DeletedChatStore;
    const images = yield* ChatImageStore;
    const drivers = yield* AgentProviderDrivers;
    const cleaning = yield* FiberMap.make<ChatId>();
    const limited = yield* makeKeyedLimit<AgentProviderId>(SESSIONS_PER_PROVIDER);

    const forgetSession = ({ provider, session }: DeletedChat) => {
      const driver = drivers.get(provider);
      return driver && Option.isSome(session)
        ? limited(provider, driver.forget(session.value).pipe(Effect.timeout(SESSION_TIMEOUT)))
        : Effect.void;
    };

    const clean = Effect.fnUntraced(
      function* (chat: DeletedChat) {
        const cleaned = yield* Effect.all([
          Effect.exit(images.remove(chat.id)),
          Effect.exit(forgetSession(chat)),
        ]);
        yield* Exit.asVoidAll(cleaned);
        yield* deleted.remove(chat.id);
      },
      Effect.ignoreCause({ log: true }),
    );

    const cleanAll = Effect.flatMap(deleted.list, (all) =>
      Effect.forEach(all, (chat) => FiberMap.run(cleaning, chat.id, { onlyIfMissing: true })(clean(chat)), {
        discard: true,
      }),
    );

    yield* Stream.tick(RETRY_INTERVAL).pipe(
      Stream.merge(chats.deletions),
      Stream.runForEach(() => cleanAll),
      keepRunning("Cleaning up deleted chats"),
      Effect.forkScoped,
    );
  }),
);
