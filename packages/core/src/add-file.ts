import type { EntryRef, SourceError } from "@starlight/contracts";
import { Effect } from "effect";
import type { SourceEntry } from "./ports.ts";
import type { LocatedDirectory } from "./projects.ts";

const EXTENSION = /(?<=.)(?:\.[^.\s]+)?$/;

const numbered = (name: string, copy: number) => (copy === 1 ? name : name.replace(EXTENSION, ` ${copy}$&`));

const addUnused = (
  { directory }: LocatedDirectory,
  name: string,
  add: (name: string) => Effect.Effect<SourceEntry, SourceError>,
) => {
  const attempt = (copy: number): Effect.Effect<EntryRef, SourceError> =>
    add(numbered(name, copy)).pipe(
      Effect.map(({ id }) => ({ source: directory.source, id })),
      Effect.catchTag("SourceError", (error) =>
        error.reason === "AlreadyExists" ? attempt(copy + 1) : Effect.fail(error),
      ),
    );
  return attempt(1);
};

export const addFile = (destination: LocatedDirectory, name: string, content: Uint8Array) =>
  addUnused(destination, name, (unused) =>
    destination.driver.writeNew(destination.directory.id, unused, content),
  );

export const addCopy = (destination: LocatedDirectory, { id, name }: SourceEntry) =>
  addUnused(destination, name, (unused) => destination.driver.copyNew(id, destination.directory.id, unused));
