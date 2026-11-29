import { useStore } from "@starlight/store";
import { useEffect, useEffectEvent } from "react";
import { draftRepositories } from "./draft-repositories.ts";
import { anyString, defineStored, defineStoredFamily, json } from "#renderer/lib/storage.ts";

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

const toDraftChats = (value: unknown): ReadonlyArray<DraftChat> =>
  Array.isArray(value) ? value.filter(isDraftChat) : [];

const draftChats = defineStored("draft-chats", json(toDraftChats), []);

export const chatDraft = defineStoredFamily((chatId) => `chat-draft.${chatId}`, anyString, "");

const isBlank = (text: string) => text.trim() === "";

export const useHasDraft = (chatId: string) => useStore(chatDraft(chatId), (text) => !isBlank(text));

export const useDraftTitle = (chatId: string) =>
  useStore(chatDraft(chatId), (text) => text.trim().split("\n", 1)[0] ?? "");

export const useDraftChats = () => useStore(draftChats);

export const findDraftChat = (id: string) => draftChats.get().find((draft) => draft.id === id);

export const discardDraftChat = (id: string) => {
  chatDraft(id).set("");
  draftRepositories(id).set(null);
  const current = draftChats.get();
  const rest = current.filter((draft) => draft.id !== id);
  if (rest.length < current.length) draftChats.set(rest);
};

export const discardProjectDrafts = (projectId: string) => {
  for (const draft of draftChats.get()) if (draft.projectId === projectId) discardDraftChat(draft.id);
};

const keepDraftChat = (draft: DraftChat) => {
  if (isBlank(chatDraft(draft.id).get())) return discardDraftChat(draft.id);
  const others = draftChats.get().filter(({ id }) => id !== draft.id);
  const createdAt = findDraftChat(draft.id)?.createdAt ?? draft.createdAt;
  draftChats.set([...others, { ...draft, createdAt }]);
};

export const useKeepDraftChatOnLeave = (id: string, projectId: string | null) => {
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
