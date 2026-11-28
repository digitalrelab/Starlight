import { useSyncExternalStore } from "react";
import { anyString, defineStoredFamily } from "#renderer/lib/storage.ts";

const drafts = defineStoredFamily((scope) => `chat-draft.${scope}`, anyString, "");

export const chatDraft = (chatId: string) => drafts(chatId);

export const newChatDraft = (projectId: string | null) => drafts(`new.${projectId ?? "agent"}`);

export const useHasDraft = (chatId: string) => {
  const { subscribe, get } = chatDraft(chatId);
  return useSyncExternalStore(subscribe, () => get().trim() !== "");
};
