import { promptTitle } from "@starlight/client";
import { createStore, type Store, useStore } from "@starlight/store";
import { useEffect, useEffectEvent, useRef, useSyncExternalStore } from "react";
import { type StartPick, toStartPick } from "#renderer/features/worktrees/start-pick.ts";
import { defineFamily } from "#renderer/lib/define-family.ts";
import { anyString, defineStored, defineStoredFamily, json } from "#renderer/lib/storage.ts";
import { deleteDraftImages, draftImageIds, type DraftImageList } from "./draft-images.ts";
import { toSentText } from "./image-references.ts";

interface FailedSend {
  readonly text: string;
  readonly imageIds: ReadonlyArray<string>;
  readonly steer: boolean;
}

export interface DraftError {
  readonly message: string;
  readonly failedSend?: FailedSend;
}

export interface ChatDraft extends DraftImageList {
  readonly text: Store<string>;
  readonly error: Store<DraftError | null>;
  readonly sending: Store<boolean>;
  readonly onLateChange?: () => void;
}

export interface DraftChat {
  readonly id: string;
  readonly projectId: string;
  readonly createdAt: number;
  readonly startPick: StartPick | null;
}

const toDraftChat = (value: unknown): ReadonlyArray<DraftChat> => {
  if (typeof value !== "object" || value === null) return [];
  const { id, projectId, createdAt, startPick } = value as Record<string, unknown>;
  return typeof id === "string" && typeof projectId === "string" && typeof createdAt === "number"
    ? [{ id, projectId, createdAt, startPick: toStartPick(startPick) }]
    : [];
};

const toDraftChats = (value: unknown): ReadonlyArray<DraftChat> =>
  Array.isArray(value) ? value.flatMap(toDraftChat) : [];

const draftChats = defineStored("draft-chats", json(toDraftChats), []);

const savedDraftChat = (draftId: string) => draftChats.get().find(({ id }) => id === draftId);

export const draftStartPick = defineFamily((draftId) =>
  createStore(savedDraftChat(draftId)?.startPick ?? null),
);

const movedDrafts = new Map<string, string>();

const draftProjectId = (draftId: string, shownIn: string) =>
  savedDraftChat(draftId)?.projectId ?? movedDrafts.get(draftId) ?? shownIn;

export const isDraftElsewhere = (draftId: string, projectId: string) =>
  draftProjectId(draftId, projectId) !== projectId;

export const chatDraft = defineFamily<ChatDraft>((id) => ({
  id,
  text: defineStored(`chat-draft.${id}`, anyString, ""),
  error: createStore<DraftError | null>(null),
  sending: createStore(false),
  images: draftImageIds(id),
}));

const deletions = new Map<string, number>();

const deleteDraft = ({ id, text, error, images }: ChatDraft) => {
  const imageIds = images.get();
  deletions.set(id, (deletions.get(id) ?? 0) + 1);
  text.set("");
  error.set(null);
  images.set([]);
  deleteDraftImages(imageIds);
};

export const editedMessageId = defineStoredFamily((chatId) => `edited-message.${chatId}`, anyString, "");

export const editDraft = (chatId: string) => chatDraft(`${chatId}.edit`);

export const discardEdit = (chatId: string) => {
  editedMessageId(chatId).set("");
  deleteDraft(editDraft(chatId));
};

export const deleteChatDraft = (chatId: string) => {
  deleteDraft(chatDraft(chatId));
  discardEdit(chatId);
};

export const joinBlocks = (before: string, after: string) =>
  [before, after].filter((part) => part !== "").join("\n\n");

export const returnToDraft = (
  { text, error, images }: ChatDraft,
  returnedText: string,
  imageIds: ReadonlyArray<string>,
) => {
  error.set(null);
  text.set(joinBlocks(returnedText, text.get()));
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

const isDraftBlank = ({ text, images }: ChatDraft) => isBlank(text.get()) && images.get().length === 0;

export const clearSentStartPick = (draft: ChatDraft) => {
  if (isDraftBlank(draft)) draftStartPick(draft.id).set(null);
};

export const useHasDraft = (chatId: string) => {
  const { text, images } = chatDraft(chatId);
  const hasText = useStore(text, (value) => !isBlank(value));
  const hasImages = useStore(images, (ids) => ids.length > 0);
  return hasText || hasImages;
};

const subscribeToDrafts = (key: string) => (listener: () => void) => {
  const ids: ReadonlyArray<string> = JSON.parse(key);
  const unsubscribes = ids.flatMap((id) => {
    const { text, images } = chatDraft(id);
    return [text.subscribe(listener), images.subscribe(listener)];
  });
  return () => {
    for (const unsubscribe of unsubscribes) unsubscribe();
  };
};

export const useDraftedIds = (ids: ReadonlyArray<string>): ReadonlySet<string> => {
  const key = JSON.stringify(ids);
  const subscribe = subscribeToDrafts(key);
  const drafted: string = useSyncExternalStore(subscribe, () =>
    JSON.stringify(ids.filter((id) => !isDraftBlank(chatDraft(id)))),
  );
  return new Set<string>(JSON.parse(drafted));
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
  draftStartPick(id).set(null);
  unlistDraftChat(id);
};

const deletedProjects = new Set<string>();

export const discardProjectDrafts = (projectId: string) => {
  deletedProjects.add(projectId);
  for (const draft of draftChats.get()) if (draft.projectId === projectId) discardDraftChat(draft.id);
};

const keepDraftChat = (id: string, projectId: string) => {
  if (deletedProjects.has(projectId)) return discardDraftChat(id);
  const content = chatDraft(id);
  if (isDraftBlank(content)) {
    content.text.set("");
    return unlistDraftChat(id);
  }
  const others = draftChats.get().filter((draft) => draft.id !== id);
  const createdAt = savedDraftChat(id)?.createdAt ?? Date.now();
  draftChats.set([...others, { id, projectId, createdAt, startPick: draftStartPick(id).get() }]);
};

export const moveDraftChat = (id: string, projectId: string) => {
  movedDrafts.set(id, projectId);
  draftStartPick(id).set(null);
  chatDraft(id).error.set(null);
  keepDraftChat(id, projectId);
};

export const useNewChatDraft = (id: string, projectId: string): ChatDraft => {
  const left = useRef(false);
  const keep = () => keepDraftChat(id, draftProjectId(id, projectId));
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
