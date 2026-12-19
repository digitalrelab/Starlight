import type { ChatDetail } from "@starlight/client";
import { createStore, useStore } from "@starlight/store";
import { defineFamily } from "#renderer/lib/define-family.ts";

const dismissedMessageId = defineFamily(() => createStore<string | null>(null));

export const useSuggestion = ({ chat, draft, messages, suggestion }: ChatDetail) => {
  const dismissed = dismissedMessageId(chat.id);
  const dismissedId = useStore(dismissed);
  const isCurrent =
    draft === null &&
    suggestion !== null &&
    suggestion.messageId === messages.at(-1)?.id &&
    suggestion.messageId !== dismissedId;
  return {
    suggestion: isCurrent ? suggestion.text : null,
    dismiss: () => {
      if (suggestion) dismissed.set(suggestion.messageId);
    },
  };
};
