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

export type ChatItem =
  | { readonly _tag: "File"; readonly ref: EntryRef }
  | { readonly _tag: "Image"; readonly image: FileId };

export const chatItemKey = (item: ChatItem) => (item._tag === "File" ? entryKey(item.ref) : item.image);

interface ChatSearch {
  readonly source?: string | undefined;
  readonly file?: string | undefined;
  readonly image?: FileId | undefined;
}

export const parseChatSearch = ({ image, ...search }: Record<string, unknown>): ChatSearch => {
  const { source, file } = parseDirectorySearch(search);
  return { source, file, image: isFileId(image) ? image : undefined };
};

export const toChatItem = ({ source, file, image }: ChatSearch): ChatItem | null => {
  if (image !== undefined) return { _tag: "Image", image };
  return source !== undefined && file !== undefined ? { _tag: "File", ref: entryRef(source, file) } : null;
};

export const chatItemLink = (chat: ChatLocation, item: ChatItem) => {
  const search: ChatSearch =
    item._tag === "Image" ? { image: item.image } : { source: item.ref.source, file: item.ref.id };
  return linkOptions({ ...chatLink(chat), search });
};
