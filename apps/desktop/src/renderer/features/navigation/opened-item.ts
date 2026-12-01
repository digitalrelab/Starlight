import { type EntryRef, entryKey, type FileId, isEntryRef, isFileId } from "@starlight/client";
import { type HistoryState, linkOptions, type ParsedLocation } from "@tanstack/react-router";

export interface FileItem {
  readonly _tag: "File";
  readonly ref: EntryRef;
}

export interface ChatImageItem {
  readonly _tag: "Image";
  readonly image: FileId;
}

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

export type OpenedItem = FileItem | ChatImageItem | ChatEditsItem | ChatPageItem | ChatChangesItem;

export interface OpenedSearch {
  readonly opened?: OpenedItem;
}

const OPENED = "opened" satisfies keyof OpenedSearch;

const parseItem = (raw: unknown): OpenedItem | undefined => {
  if (typeof raw !== "object" || raw === null) return undefined;
  const { _tag, ref, image, messageId, pageId } = raw as Record<string, unknown>;
  switch (_tag) {
    case "File":
      return isEntryRef(ref) ? { _tag, ref } : undefined;
    case "Image":
      return isFileId(image) ? { _tag, image } : undefined;
    case "Edits":
      return typeof messageId === "string" && isEntryRef(ref) ? { _tag, messageId, ref } : undefined;
    case "Page":
      return typeof pageId === "string" ? { _tag, pageId } : undefined;
    case "Changes":
      return ref === null || isEntryRef(ref) ? { _tag, ref } : undefined;
    default:
      return undefined;
  }
};

export const parseOpenedSearch = ({ opened }: Record<string, unknown>): OpenedSearch => {
  const item = parseItem(opened);
  return item ? { opened: item } : {};
};

type CurrentState = ParsedLocation["state"];

export const overPage = ({ pageIndex, __TSR_index }: CurrentState): HistoryState => ({
  pageIndex: pageIndex ?? __TSR_index,
});

export const openedLink = (opened: OpenedItem) =>
  linkOptions({ to: ".", search: (search) => ({ ...search, opened }), state: overPage });

export const composeLink = (file: EntryRef) => ({
  ...openedLink({ _tag: "File", ref: file }),
  state: (state: CurrentState): HistoryState => ({ ...overPage(state), composing: entryKey(file) }),
});

export const pageHref = (href: string) => {
  const [path = "", query] = href.split("?", 2);
  const search = new URLSearchParams(query);
  if (!search.has(OPENED)) return href;
  search.delete(OPENED);
  return search.size > 0 ? `${path}?${search}` : path;
};
