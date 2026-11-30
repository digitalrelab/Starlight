import { promptTitle } from "@starlight/client";
import { createStore, type Store, useStore } from "@starlight/store";
import { useEffect, useEffectEvent, useRef } from "react";
import { type CopyPick, toCopyPick } from "#renderer/features/worktrees/copy-pick.ts";
import { anyString, defineStored, defineStoredFamily, json } from "#renderer/lib/storage.ts";
import { deleteDraftImages, draftImageIds, type DraftImageList } from "./draft-images.ts";
import { toSentText } from "./image-references.ts";

export interface ChatDraft extends DraftImageList {
  readonly text: Store<string>;
  readonly onLateChange?: () => void;
}

export interface DraftChat {
  readonly id: string;
  readonly projectId: string;
  readonly createdAt: number;
  readonly pick: CopyPick | null;
}

const toDraftChat = (value: unknown): ReadonlyArray<DraftChat> => {
  if (typeof value !== "object" || value === null) return [];
  const { id, projectId, createdAt, pick } = value as Record<string, unknown>;
  return typeof id === "string" && typeof projectId === "string" && typeof createdAt === "number"
    ? [{ id, projectId, createdAt, pick: toCopyPick(pick) }]
    : [];
};

const toDraftChats = (value: unknown): ReadonlyArray<DraftChat> =>
  Array.isArray(value) ? value.flatMap(toDraftChat) : [];

const draftChats = defineStored("draft-chats", json(toDraftChats), []);

const copyPicks = new Map<string, Store<CopyPick | null>>();

export const draftCopyPick = (draftId: string) => {
  const existing = copyPicks.get(draftId);
  if (existing) return existing;
  const pick = createStore(draftChats.get().find(({ id }) => id === draftId)?.pick ?? null);
  copyPicks.set(draftId, pick);
  return pick;
};

const draftText = defineStoredFamily((chatId) => `chat-draft.${chatId}`, anyString, "");

export const chatDraft = (chatId: string): ChatDraft => ({
  id: chatId,
  text: draftText(chatId),
  images: draftImageIds(chatId),
});

const deletions = new Map<string, number>();

export const deleteChatDraft = (chatId: string) => {
  const { text, images } = chatDraft(chatId);
  const imageIds = images.get();
  deletions.set(chatId, (deletions.get(chatId) ?? 0) + 1);
  text.set("");
  images.set([]);
  deleteDraftImages(imageIds);
};

export const returnToDraft = (
  { text, images }: ChatDraft,
  returnedText: string,
  imageIds: ReadonlyArray<string>,
) => {
  text.set([returnedText, text.get()].filter((part) => part !== "").join("\n\n"));
  images.set([...imageIds, ...images.get()]);
};

export const changeDraftLater = (draft: ChatDraft) => {
  const deletionsBefore = deletions.get(draft.id);
  return (imageIds: ReadonlyArray<string>, change: () => void) => {
    if (deletions.get(draft.id) !== deletionsBefore) return deleteDraftImages(imageIds);
    change();
    draft.onLateChange?.();
  };
};

const isBlank = (text: string) => text.trim() === "";

export const useHasDraft = (chatId: string) => {
  const { text, images } = chatDraft(chatId);
  const hasText = useStore(text, (value) => !isBlank(value));
  const hasImages = useStore(images, (ids) => ids.length > 0);
  return hasText || hasImages;
};

export const useDraftTitle = (chatId: string) => {
  const { text, images } = chatDraft(chatId);
  const ids = useStore(images);
  return useStore(text, (value) => promptTitle(toSentText(value, ids), ids.length));
};

export const useDraftChats = () => useStore(draftChats);

const unlistDraftChat = (id: string) => {
  const current = draftChats.get();
  const rest = current.filter((draft) => draft.id !== id);
  if (rest.length < current.length) draftChats.set(rest);
};

export const discardDraftChat = (id: string) => {
  deleteChatDraft(id);
  unlistDraftChat(id);
};

const deletedProjects = new Set<string>();

export const discardProjectDrafts = (projectId: string) => {
  deletedProjects.add(projectId);
  for (const draft of draftChats.get()) if (draft.projectId === projectId) discardDraftChat(draft.id);
};

const keepDraftChat = (draft: DraftChat) => {
  if (deletedProjects.has(draft.projectId)) return discardDraftChat(draft.id);
  const { text, images } = chatDraft(draft.id);
  if (isBlank(text.get()) && images.get().length === 0) {
    text.set("");
    return unlistDraftChat(draft.id);
  }
  const current = draftChats.get();
  const others = current.filter(({ id }) => id !== draft.id);
  const createdAt = current.find(({ id }) => id === draft.id)?.createdAt ?? draft.createdAt;
  draftChats.set([...others, { ...draft, createdAt }]);
};

export const useNewChatDraft = (id: string, projectId: string): ChatDraft => {
  const left = useRef(false);
  const keep = () => keepDraftChat({ id, projectId, createdAt: Date.now(), pick: draftCopyPick(id).get() });
  const keepOnLeave = useEffectEvent(keep);
  useEffect(() => {
    const onLeave = () => keepOnLeave();
    left.current = false;
    window.addEventListener("pagehide", onLeave);
    return () => {
      left.current = true;
      window.removeEventListener("pagehide", onLeave);
      onLeave();
    };
  }, []);
  return {
    ...chatDraft(id),
    onLateChange: () => {
      if (left.current) keep();
    },
  };
};
