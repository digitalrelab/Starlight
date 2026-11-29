import { type Store, useStore } from "@starlight/store";
import { useEffect, useEffectEvent } from "react";
import { anyString, defineStored, defineStoredFamily, json } from "#renderer/lib/storage.ts";

export interface DraftChat {
  readonly id: string;
  readonly projectId: string;
  readonly createdAt: number;
}

const isDraftChat = (value: unknown): value is DraftChat => {
  if (typeof value !== "object" || value === null) return false;
  const { id, projectId, createdAt } = value as Record<string, unknown>;
  return typeof id === "string" && typeof projectId === "string" && typeof createdAt === "number";
};

const toDraftChats = (value: unknown): ReadonlyArray<DraftChat> =>
  Array.isArray(value) ? value.filter(isDraftChat) : [];

const draftChats = defineStored("draft-chats", json(toDraftChats), []);

export const chatDraft = defineStoredFamily((chatId) => `chat-draft.${chatId}`, anyString, "");

export const returnToDraft = (draft: Store<string>, text: string) => {
  const typed = draft.get();
  draft.set(typed === "" ? text : `${text}\n\n${typed}`);
};

const isBlank = (text: string) => text.trim() === "";

export const useHasDraft = (chatId: string) => useStore(chatDraft(chatId), (text) => !isBlank(text));

export const useDraftTitle = (chatId: string) =>
  useStore(chatDraft(chatId), (text) => text.trim().split("\n", 1)[0] ?? "");

export const useDraftChats = () => useStore(draftChats);

export const discardDraftChat = (id: string) => {
  chatDraft(id).set("");
  const current = draftChats.get();
  const rest = current.filter((draft) => draft.id !== id);
  if (rest.length < current.length) draftChats.set(rest);
};

export const discardProjectDrafts = (projectId: string) => {
  for (const draft of draftChats.get()) if (draft.projectId === projectId) discardDraftChat(draft.id);
};

const keepDraftChat = (draft: DraftChat) => {
  if (isBlank(chatDraft(draft.id).get())) return discardDraftChat(draft.id);
  const current = draftChats.get();
  const others = current.filter(({ id }) => id !== draft.id);
  const createdAt = current.find(({ id }) => id === draft.id)?.createdAt ?? draft.createdAt;
  draftChats.set([...others, { ...draft, createdAt }]);
};

export const useKeepDraftChatOnLeave = (id: string, projectId: string) => {
  const keep = useEffectEvent(() => keepDraftChat({ id, projectId, createdAt: Date.now() }));
  useEffect(() => {
    const onLeave = () => keep();
    window.addEventListener("pagehide", onLeave);
    return () => {
      window.removeEventListener("pagehide", onLeave);
      onLeave();
    };
  }, []);
};
