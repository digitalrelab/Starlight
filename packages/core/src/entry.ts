import type { Entry, FileId, SourceId } from "@starlight/contracts";
import type { SourceEntry } from "./ports.ts";

export const toEntry = (
  source: SourceId,
  { id, key, name, kind, size, createdAt, modifiedAt, hidden }: SourceEntry,
  fileId: FileId | null,
): Entry => ({
  ref: { source, id },
  sourceKey: key,
  fileId,
  name,
  kind,
  size,
  createdAt,
  modifiedAt,
  hidden,
});
