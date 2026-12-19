import { promptTitle } from "@starlight/client";
import { createStore, type ReadableStore, type Store, useStore } from "@starlight/store";
import { useEffect, useEffectEvent, useRef } from "react";
import { type StartPick, toStartPick } from "#renderer/features/worktrees/start-pick.ts";
import { defineFamily } from "#renderer/lib/define-family.ts";
import { anyString, defineStored, defineStoredFamily, json } from "#renderer/lib/storage.ts";
import { useStableItems } from "#renderer/lib/use-stable-items.ts";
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

export const isDraftChat = (id: string) => savedDraftChat(id) !== undefined;

export const draftStartPick = defineFamily((draftId) =>
  createStore(savedDraftChat(draftId)?.startPick ?? null),
);

const movedDrafts = new Map<string, string>();

const draftProjectId = (draftId: string, shownIn: string) =>
  savedDraftChat(draftId)?.projectId ?? movedDrafts.get(draftId) ?? shownIn;

export const isDraftElsewhere = (draftId: string, projectId: string) =>
  draftProjectId(draftId, projectId) !== projectId;

const toTime = (value: unknown) => (typeof value === "number" ? value : 0);

const draftEditedAt = defineStoredFamily((id) => `chat-draft-edited-at.${id}`, json(toTime), 0);

export const chatDraft = defineFamily((id) => {
  const draft = {
    id,
    text: defineStored(`chat-draft.${id}`, anyString, ""),
    error: createStore<DraftError | null>(null),
    sending: createStore(false),
    images: draftImageIds(id),
  };
  const editedAt = createStore(isDraftBlank(draft) ? undefined : draftEditedAt(id).get());
  const noteEdit = () => {
    const time = isDraftBlank(draft) ? undefined : Date.now();
    draftEditedAt(id).set(time ?? 0);
    editedAt.set(time);
  };
  draft.text.subscribe(noteEdit);
  draft.images.subscribe(noteEdit);
  return { ...draft, editedAt };
});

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

const isDraftBlank = ({ text, images }: ChatDraft) => text.get().trim() === "" && images.get().length === 0;

export const clearSentStartPick = (draft: ChatDraft) => {
  if (isDraftBlank(draft)) draftStartPick(draft.id).set(null);
};

export const useHasDraft = (chatId: string) =>
  useStore(chatDraft(chatId).editedAt, (time) => time !== undefined);

const draftTimes = (chatIds: ReadonlyArray<string>): ReadableStore<ReadonlyMap<string, number>> => {
  const drafts = chatIds.map(chatDraft);
  let times = new Map<string, number>();
  return {
    get: () => {
      if (drafts.some(({ id, editedAt }) => times.get(id) !== editedAt.get())) {
        times = new Map();
        for (const { id, editedAt } of drafts) {
          const time = editedAt.get();
          if (time !== undefined) times.set(id, time);
        }
      }
      return times;
    },
    subscribe: (listener) => {
      const stops = drafts.map(({ editedAt }) => editedAt.subscribe(listener));
      return () => {
        for (const stop of stops) stop();
      };
    },
  };
};

export const useDraftEditTimes = (chatIds: ReadonlyArray<string>) => {
  const ids = useStableItems(chatIds);
  return useStore(draftTimes(ids));
};

export const useDraftedIds = (chatIds: ReadonlyArray<string>) => [...useDraftEditTimes(chatIds).keys()];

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

export const discardDraft = (id: string) => {
  deleteDraft(chatDraft(id));
  draftStartPick(id).set(null);
  unlistDraftChat(id);
};

const deletedProjects = new Set<string>();

export const discardProjectDrafts = (projectId: string) => {
  deletedProjects.add(projectId);
  for (const draft of draftChats.get()) if (draft.projectId === projectId) discardDraft(draft.id);
};

const keepDraftChat = (id: string, projectId: string) => {
  if (deletedProjects.has(projectId)) return discardDraft(id);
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
