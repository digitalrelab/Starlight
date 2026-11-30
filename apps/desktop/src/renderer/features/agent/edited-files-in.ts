import { type ChatMessage, type EditedFile, entryKey, sumLineTotals } from "@starlight/client";

export const editedFilesIn = (parts: ChatMessage["parts"]): ReadonlyArray<EditedFile> => {
  const files = new Map<string, EditedFile>();
  for (const edit of parts.flatMap((part) => (part._tag === "Tool" ? (part.edits ?? []) : []))) {
    const key = entryKey(edit.ref);
    const earlier = files.get(key);
    files.set(key, earlier ? { ...edit, ...sumLineTotals([earlier, edit]) } : edit);
  }
  return [...files.values()];
};
