import { Effect, Schema } from "effect";
import { LiveCardTarget } from "#live-card-target.ts";
import { LiveCards } from "#live-cards.ts";
import { phrase, text, tool } from "./tool.ts";

const SHOWN =
  "The card is in your reply. It updates until its status is final, but not if it runs again later. Don't wait for it or check it yourself.";

export const makeLiveCardTools = Effect.gen(function* () {
  const liveCards = yield* LiveCards;

  return [
    tool(
      "show_live_card",
      "Show a card in your reply that Starlight keeps up to date. Use it after you push a commit, to show its GitHub checks, or when the user asks to follow them.",
      Schema.Struct({ target: LiveCardTarget }),
      () => Effect.succeed(phrase("Check", "its status")),
      (chat, { target }) =>
        Effect.gen(function* () {
          const { id, content } = yield* liveCards.add(chat.id, target);
          yield* chat.showLiveCard(id);
          return text(`${SHOWN} Status: ${content.status}.`);
        }),
    ),
  ];
});
