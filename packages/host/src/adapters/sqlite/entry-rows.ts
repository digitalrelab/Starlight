import { EntryId, EntryKind, FileId, SourceId, SourceKey } from "@starlight/contracts";
import type { FoundEntry, StoredEntry } from "@starlight/core";
import { Schema } from "effect";

export const EntryRow = Schema.Struct({
  id: EntryId,
  key: SourceKey,
  name: Schema.String,
  kind: EntryKind,
  size: Schema.Number,
  created_at: Schema.Number,
  modified_at: Schema.Number,
  hidden: Schema.BooleanFromBit,
  ignored: Schema.BooleanFromBit,
  file_id: Schema.NullOr(FileId),
});

export const ENTRY_COLUMNS = "id, key, name, kind, size, created_at, modified_at, hidden, ignored, file_id";

export const toEntry = (row: typeof EntryRow.Type): StoredEntry => ({
  id: row.id,
  key: row.key,
  name: row.name,
  kind: row.kind,
  size: row.size,
  createdAt: row.created_at,
  modifiedAt: row.modified_at,
  hidden: row.hidden,
  ignored: row.ignored,
  fileId: row.file_id,
});

export const FoundRow = Schema.Struct({ ...EntryRow.fields, source: SourceId });

export const toFound = (row: typeof FoundRow.Type): FoundEntry => ({ ...toEntry(row), source: row.source });
