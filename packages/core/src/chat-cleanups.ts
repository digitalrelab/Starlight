import { ChatId } from "@starlight/contracts";
import { Effect, Layer } from "effect";
import { Cleanups } from "./cleanups.ts";
import { AgentProviderDrivers, ChatImageStore } from "./ports.ts";

export const ChatCleanupsLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const cleanups = yield* Cleanups;
    const images = yield* ChatImageStore;
    const drivers = yield* AgentProviderDrivers;

    yield* cleanups.handle("chat-images", (id) => images.removeAll(ChatId.make(id)));
    yield* Effect.forEach(
      drivers,
      ([provider, { forget }]) => cleanups.handle(`${provider}-session`, forget),
      { discard: true },
    );
  }),
);
