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

export interface ChatChangesItem {
  readonly _tag: "Changes";
  readonly ref: EntryRef | null;
}

export type ChatItem = ChatFileItem | ChatEditsItem | ChatPageItem | ChatChangesItem;

export const chatItemKey = (item: ChatFileItem) => (item._tag === "File" ? entryKey(item.ref) : item.image);

interface ChatSearch {
  readonly source?: string | undefined;
  readonly file?: string | undefined;
  readonly image?: FileId | undefined;
  readonly page?: string | undefined;
  readonly editedIn?: string | undefined;
  readonly changes?: true | undefined;
}

export const parseChatSearch = ({
  image,
  page,
  editedIn,
  changes,
  ...search
}: Record<string, unknown>): ChatSearch => {
  const { source, file } = parseDirectorySearch(search);
  return {
    source,
    file,
    image: isFileId(image) ? image : undefined,
    page: typeof page === "string" ? page : undefined,
    editedIn: typeof editedIn === "string" ? editedIn : undefined,
    changes: changes === true ? changes : undefined,
  };
};

export const toChatItem = ({ source, file, image, page, editedIn, changes }: ChatSearch): ChatItem | null => {
  if (image !== undefined) return { _tag: "Image", image };
  if (page !== undefined) return { _tag: "Page", pageId: page };
  const ref = source === undefined || file === undefined ? null : entryRef(source, file);
  if (changes) return { _tag: "Changes", ref };
  if (ref === null) return null;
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
    case "Changes":
      return { source: item.ref?.source, file: item.ref?.id, changes: true };
  }
};

export const chatItemLink = (chat: ChatLocation, item: ChatItem) =>
  linkOptions({ ...chatLink(chat), search: toChatSearch(item) });
