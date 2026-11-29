import { type ChatMessage, type EditedFile, entryKey } from "@starlight/client";

export type LineTotals = Pick<EditedFile, "added" | "removed">;

const NONE: LineTotals = { added: 0, removed: 0 };

const sum = (a: LineTotals, b: LineTotals): LineTotals => ({
  added: a.added + b.added,
  removed: a.removed + b.removed,
});

export const totalsOf = (files: ReadonlyArray<EditedFile>) => files.reduce(sum, NONE);

export const editedFilesIn = (parts: ChatMessage["parts"]): ReadonlyArray<EditedFile> => {
  const files = new Map<string, EditedFile>();
  for (const edit of parts.flatMap((part) => (part._tag === "Tool" ? (part.edits ?? []) : []))) {
    const key = entryKey(edit.ref);
    files.set(key, { ...edit, ...sum(files.get(key) ?? NONE, edit) });
  }
  return [...files.values()];
};
