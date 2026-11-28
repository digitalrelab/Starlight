import type { Entry, EntryId, FileId, SourceId } from "@starlight/contracts";
import { Effect, Option } from "effect";
import type { SourceDriver, SourceEntry } from "./ports.ts";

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

export const statCanonical = (driver: SourceDriver, id: EntryId) =>
  Effect.map(Effect.all([driver.canonicalize(id), driver.stat(id)]), ([canonical, found]) =>
    canonical === id ? Option.some(found) : Option.none(),
  );
