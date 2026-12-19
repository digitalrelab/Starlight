import type { ChatDetail } from "@starlight/client";
import type { Suggestion } from "@starlight/markdown/editor";
import { createStore, useStore } from "@starlight/store";
import { defineFamily } from "#renderer/lib/define-family.ts";

const dismissedReplyId = defineFamily(() => createStore<string | null>(null));

export const useSuggestion = (
  { chat, suggestion }: ChatDetail,
  latestId: string | undefined,
): Suggestion | null => {
  const dismissed = dismissedReplyId(chat.id);
  const dismissedId = useStore(dismissed);
  if (!suggestion || suggestion.replyId !== latestId || latestId === dismissedId) return null;
  return { text: suggestion.text, dismiss: () => dismissed.set(latestId) };
};
