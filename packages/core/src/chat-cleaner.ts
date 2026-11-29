import { Duration, Effect, Exit, Layer, Option, Stream } from "effect";
import { Chats } from "./chats.ts";
import { keepRunning } from "./keep-running.ts";
import { AgentProviderDrivers, ChatImageStore, type DeletedChat, DeletedChatStore } from "./ports.ts";

const RETRY_INTERVAL = Duration.minutes(15);
const TIMEOUT = Duration.minutes(1);
const CONCURRENCY = 8;

export const ChatCleanerLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const chats = yield* Chats;
    const deleted = yield* DeletedChatStore;
    const images = yield* ChatImageStore;
    const drivers = yield* AgentProviderDrivers;

    const forgetSession = ({ provider, session }: DeletedChat) => {
      const driver = drivers.get(provider);
      return driver && Option.isSome(session) ? driver.forget(session.value) : Effect.void;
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
      Effect.timeout(TIMEOUT),
      Effect.ignoreCause({ log: true }),
    );

    const cleanAll = Effect.flatMap(deleted.list, (all) =>
      Effect.forEach(all, clean, { concurrency: CONCURRENCY, discard: true }),
    );

    yield* Stream.tick(RETRY_INTERVAL).pipe(
      Stream.merge(chats.deletions),
      Stream.runForEach(() => cleanAll),
      keepRunning("Cleaning up deleted chats"),
      Effect.forkScoped,
    );
  }),
);
