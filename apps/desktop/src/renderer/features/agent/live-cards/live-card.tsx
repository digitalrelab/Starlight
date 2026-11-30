import { use } from "react";
import { ChecksCard } from "./checks-card.tsx";
import { LiveCards } from "./live-cards.ts";

export const LiveCard = ({ id }: { readonly id: string }) => {
  const chat = use(LiveCards);
  const card = chat?.cards.find((each) => each.id === id);
  if (!chat || !card) return null;
  const { content, problem } = card;
  const state = { chatId: chat.chatId, cardId: id, problem };
  switch (content._tag) {
    case "Checks":
      return <ChecksCard {...state} checks={content} onFix={chat.onFix} />;
  }
};
