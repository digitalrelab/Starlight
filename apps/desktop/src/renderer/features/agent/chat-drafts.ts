import { useEffect, useSyncExternalStore } from "react";
import { anyString, defineStored, defineStoredFamily, json } from "#renderer/lib/storage.ts";
import { useStore } from "#renderer/lib/store.ts";

export interface DraftChat {
  readonly id: string;
  readonly projectId: string | null;
  readonly createdAt: number;
}

const isDraftChat = (value: unknown): value is DraftChat => {
  if (typeof value !== "object" || value === null) return false;
  const { id, projectId, createdAt } = value as Record<string, unknown>;
  return (
    typeof id === "string" &&
    (typeof projectId === "string" || projectId === null) &&
    typeof createdAt === "number"
  );
};

const NO_DRAFT_CHATS: ReadonlyArray<DraftChat> = [];

const draftChats = defineStored(
  "chat-drafts",
  json((value) => (Array.isArray(value) ? value.filter(isDraftChat) : NO_DRAFT_CHATS)),
  NO_DRAFT_CHATS,
);

export const chatDraft = defineStoredFamily((chatId) => `chat-draft.${chatId}`, anyString, "");

const isBlank = (text: string) => text.trim() === "";

export const useHasDraft = (chatId: string) => {
  const { subscribe, get } = chatDraft(chatId);
  return useSyncExternalStore(subscribe, () => !isBlank(get()));
};

export const useDraftTitle = (chatId: string) => {
  const { subscribe, get } = chatDraft(chatId);
  return useSyncExternalStore(subscribe, () => get().trim().split("\n", 1)[0] ?? "");
};

export const useDraftChats = (projectId: string | null) =>
  useStore(draftChats).filter((draft) => draft.projectId === projectId);

export const discardDraftChat = (id: string) => {
  chatDraft(id).set("");
  const rest = draftChats.get().filter((draft) => draft.id !== id);
  draftChats.set(rest.length > 0 ? rest : NO_DRAFT_CHATS);
};

const keepDraftChat = (draft: DraftChat) => {
  if (isBlank(chatDraft(draft.id).get())) return discardDraftChat(draft.id);
  const current = draftChats.get();
  if (!current.some(({ id }) => id === draft.id)) draftChats.set([...current, draft]);
};

export const useDraftChatOnLeave = (id: string, projectId: string | null) =>
  useEffect(() => {
    const keep = () => keepDraftChat({ id, projectId, createdAt: Date.now() });
    window.addEventListener("pagehide", keep);
    return () => {
      window.removeEventListener("pagehide", keep);
      keep();
    };
  }, [id, projectId]);
