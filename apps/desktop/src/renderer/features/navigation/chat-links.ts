import { type Chat, type EntryRef, entryKey, entryRef, type FileId, isFileId } from "@starlight/client";
import { linkOptions } from "@tanstack/react-router";
import { parseDirectorySearch } from "./directory-search.ts";

interface NewChatSearch {
  readonly draft?: string;
}

export const parseNewChatSearch = ({ draft }: Record<string, unknown>): NewChatSearch =>
  typeof draft === "string" ? { draft } : {};

export const newChatLink = (projectId: string, draft?: string) => {
  const search: NewChatSearch = draft === undefined ? {} : { draft };
  return linkOptions({ to: "/p/$projectId/agent", params: { projectId }, search });
};

type ChatLocation = Pick<Chat, "id" | "projectId">;

export const chatLink = ({ id, projectId }: ChatLocation) =>
  linkOptions({ to: "/p/$projectId/chats/$chatId", params: { projectId, chatId: id } });

export type ChatFileItem =
  | { readonly _tag: "File"; readonly ref: EntryRef }
  | { readonly _tag: "Image"; readonly image: FileId };

export interface ChatEditsItem {
  readonly _tag: "Edits";
  readonly messageId: string;
  readonly ref: EntryRef;
}

export type ChatItem = ChatFileItem | ChatEditsItem;

export const chatItemKey = (item: ChatFileItem) => (item._tag === "File" ? entryKey(item.ref) : item.image);

interface ChatSearch {
  readonly source?: string | undefined;
  readonly file?: string | undefined;
  readonly image?: FileId | undefined;
  readonly edits?: string | undefined;
}

export const parseChatSearch = ({ image, edits, ...search }: Record<string, unknown>): ChatSearch => {
  const { source, file } = parseDirectorySearch(search);
  return {
    source,
    file,
    image: isFileId(image) ? image : undefined,
    edits: typeof edits === "string" ? edits : undefined,
  };
};

export const toChatItem = ({ source, file, image, edits }: ChatSearch): ChatItem | null => {
  if (image !== undefined) return { _tag: "Image", image };
  if (source === undefined || file === undefined) return null;
  const ref = entryRef(source, file);
  return edits === undefined ? { _tag: "File", ref } : { _tag: "Edits", messageId: edits, ref };
};

const toChatSearch = (item: ChatItem): ChatSearch => {
  switch (item._tag) {
    case "Image":
      return { image: item.image };
    case "File":
      return { source: item.ref.source, file: item.ref.id };
    case "Edits":
      return { source: item.ref.source, file: item.ref.id, edits: item.messageId };
  }
};

export const chatItemLink = (chat: ChatLocation, item: ChatItem) =>
  linkOptions({ ...chatLink(chat), search: toChatSearch(item) });
