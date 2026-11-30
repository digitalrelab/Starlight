import type { EntryRef } from "@starlight/client";
import { parseDirectorySearch, toDirectory } from "./directory-search.ts";

export interface ChangesItem {
  readonly directory: EntryRef;
  readonly path?: string;
}

export interface ChangesSearch {
  readonly changes?: ChangesItem;
}

export const parseChangesSearch = ({ changes }: { readonly changes?: unknown }): ChangesSearch => {
  if (typeof changes !== "object" || changes === null) return {};
  const { directory, path } = changes as Record<keyof ChangesItem, unknown>;
  if (typeof directory !== "object" || directory === null) return {};
  const { source, id } = directory as Record<keyof EntryRef, unknown>;
  const ref = toDirectory(parseDirectorySearch({ source, entry: id }));
  return ref ? { changes: { directory: ref, ...(typeof path === "string" && { path }) } } : {};
};
