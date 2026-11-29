import { type ChatMessage, type EditedFile, entryKey } from "@starlight/client";

export const editedFilesIn = (parts: ChatMessage["parts"]): ReadonlyArray<EditedFile> => {
  const files = new Map<string, EditedFile>();
  for (const edit of parts.flatMap((part) => (part._tag === "Tool" ? (part.edits ?? []) : []))) {
    const key = entryKey(edit.ref);
    const { added = 0, removed = 0 } = files.get(key) ?? {};
    files.set(key, { ...edit, added: added + edit.added, removed: removed + edit.removed });
  }
  return [...files.values()];
};
