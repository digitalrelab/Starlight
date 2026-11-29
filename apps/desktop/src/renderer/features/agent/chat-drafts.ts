import { type Store, useStore } from "@starlight/store";
import { useEffect, useEffectEvent } from "react";
import { anyString, defineStored, defineStoredFamily, json } from "#renderer/lib/storage.ts";
import { deleteDraftImages, draftImageIds } from "./draft-images.ts";

export interface ChatDraft {
  readonly id: string;
  readonly text: Store<string>;
  readonly images: Store<ReadonlyArray<string>>;
}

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

const draftText = defineStoredFamily((chatId) => `chat-draft.${chatId}`, anyString, "");

export const chatDraft = (chatId: string): ChatDraft => ({
  id: chatId,
  text: draftText(chatId),
  images: draftImageIds(chatId),
});

export const clearChatDraft = (chatId: string) => {
  const { text, images } = chatDraft(chatId);
  const ids = images.get();
  text.set("");
  images.set([]);
  deleteDraftImages(ids);
};

export const returnToDraft = (draft: ChatDraft, text: string, imageIds: ReadonlyArray<string>) => {
  draft.text.set([text, draft.text.get()].filter((part) => part !== "").join("\n\n"));
  draft.images.set([...imageIds, ...draft.images.get()]);
};

const isBlank = (text: string) => text.trim() === "";

export const useHasDraft = (chatId: string) => {
  const { text, images } = chatDraft(chatId);
  const hasText = useStore(text, (value) => !isBlank(value));
  const hasImages = useStore(images, (ids) => ids.length > 0);
  return hasText || hasImages;
};

export const useDraftTitle = (chatId: string) =>
  useStore(draftText(chatId), (text) => text.trim().split("\n", 1)[0] ?? "");

export const useDraftChats = () => useStore(draftChats);

export const discardDraftChat = (id: string) => {
  clearChatDraft(id);
  const current = draftChats.get();
  const rest = current.filter((draft) => draft.id !== id);
  if (rest.length < current.length) draftChats.set(rest);
};

export const discardProjectDrafts = (projectId: string) => {
  for (const draft of draftChats.get()) if (draft.projectId === projectId) discardDraftChat(draft.id);
};

const keepDraftChat = (draft: DraftChat) => {
  const { text, images } = chatDraft(draft.id);
  if (isBlank(text.get()) && images.get().length === 0) return discardDraftChat(draft.id);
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
