import type { ChatDetail } from "@starlight/client";
import type { Suggestion } from "@starlight/markdown/editor";
import { createStore, useStore } from "@starlight/store";
import { defineFamily } from "#renderer/lib/define-family.ts";

const dismissedReplyId = defineFamily(() => createStore<string | null>(null));

export const useSuggestion = ({ chat, draft, messages, suggestion }: ChatDetail): Suggestion | null => {
  const dismissed = dismissedReplyId(chat.id);
  const dismissedId = useStore(dismissed);
  if (!suggestion || draft) return null;
  const { replyId, text } = suggestion;
  if (replyId === dismissedId || replyId !== messages.at(-1)?.id) return null;
  return { text, dismiss: () => dismissed.set(replyId) };
};
