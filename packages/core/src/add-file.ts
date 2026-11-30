import type { EntryRef, SourceError } from "@starlight/contracts";
import { Effect } from "effect";
import type { SourceEntry } from "./ports.ts";
import type { LocatedDirectory } from "./projects.ts";

const EXTENSION = /(?<=.)(?:\.[^.\s]+)?$/;

const numbered = (name: string, copy: number) => (copy === 1 ? name : name.replace(EXTENSION, ` ${copy}$&`));

const withUnusedName = (
  directory: EntryRef,
  name: string,
  add: (candidate: string) => Effect.Effect<SourceEntry, SourceError>,
  copy = 1,
): Effect.Effect<EntryRef, SourceError> =>
  add(numbered(name, copy)).pipe(
    Effect.map(({ id }) => ({ source: directory.source, id })),
    Effect.catchTag("SourceError", (error) =>
      error.reason === "AlreadyExists" ? withUnusedName(directory, name, add, copy + 1) : Effect.fail(error),
    ),
  );

export const addFile = ({ driver, directory }: LocatedDirectory, name: string, content: Uint8Array) =>
  withUnusedName(directory, name, (candidate) => driver.writeNew(directory.id, candidate, content));

export const addCopy = (
  { driver, directory }: LocatedDirectory,
  { id, name }: SourceEntry,
  report: (copied: number) => void,
) =>
  driver.stageCopy(id, directory.id, report).pipe(
    Effect.flatMap((staged) =>
      Effect.uninterruptible(
        withUnusedName(directory, name, (candidate) => driver.placeNew(staged, directory.id, candidate)),
      ),
    ),
    Effect.scoped,
  );
