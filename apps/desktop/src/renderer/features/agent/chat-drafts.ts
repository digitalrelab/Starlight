import { useStore } from "@starlight/store";
import { useEffect } from "react";
import { draftAccess } from "./access.ts";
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

export const useDraftChats = (projectId: string | null) =>
  useStore(draftChats).filter((draft) => draft.projectId === projectId);

export const discardDraftChat = (id: string) => {
  chatDraft(id).set("");
  draftRepositories(id).set(null);
  draftAccess(id).set("default");
  const current = draftChats.get();
  const rest = current.filter((draft) => draft.id !== id);
  if (rest.length < current.length) draftChats.set(rest);
};

const keepDraftChat = (draft: DraftChat) => {
  if (isBlank(chatDraft(draft.id).get())) return discardDraftChat(draft.id);
  const current = draftChats.get();
  if (!current.some(({ id }) => id === draft.id)) draftChats.set([...current, draft]);
};

export const useKeepDraftChatOnLeave = (id: string, projectId: string | null) =>
  useEffect(() => {
    const keep = () => keepDraftChat({ id, projectId, createdAt: Date.now() });
    window.addEventListener("pagehide", keep);
    return () => {
      window.removeEventListener("pagehide", keep);
      keep();
    };
  }, [id, projectId]);
