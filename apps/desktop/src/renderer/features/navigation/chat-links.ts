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

export interface ChatPageItem {
  readonly _tag: "Page";
  readonly pageId: string;
}

export type ChatItem = ChatFileItem | ChatEditsItem | ChatPageItem;

export const chatItemKey = (item: ChatFileItem) => (item._tag === "File" ? entryKey(item.ref) : item.image);

interface ChatSearch {
  readonly source?: string | undefined;
  readonly file?: string | undefined;
  readonly image?: FileId | undefined;
  readonly page?: string | undefined;
  readonly editedIn?: string | undefined;
}

export const parseChatSearch = ({
  image,
  page,
  editedIn,
  ...search
}: Record<string, unknown>): ChatSearch => {
  const { source, file } = parseDirectorySearch(search);
  return {
    source,
    file,
    image: isFileId(image) ? image : undefined,
    page: typeof page === "string" ? page : undefined,
    editedIn: typeof editedIn === "string" ? editedIn : undefined,
  };
};

export const toChatItem = ({ source, file, image, page, editedIn }: ChatSearch): ChatItem | null => {
  if (image !== undefined) return { _tag: "Image", image };
  if (page !== undefined) return { _tag: "Page", pageId: page };
  if (source === undefined || file === undefined) return null;
  const ref = entryRef(source, file);
  return editedIn === undefined ? { _tag: "File", ref } : { _tag: "Edits", messageId: editedIn, ref };
};

const toChatSearch = (item: ChatItem): ChatSearch => {
  switch (item._tag) {
    case "Image":
      return { image: item.image };
    case "Page":
      return { page: item.pageId };
    case "File":
      return { source: item.ref.source, file: item.ref.id };
    case "Edits":
      return { source: item.ref.source, file: item.ref.id, editedIn: item.messageId };
  }
};

export const chatItemLink = (chat: ChatLocation, item: ChatItem) =>
  linkOptions({ ...chatLink(chat), search: toChatSearch(item) });
