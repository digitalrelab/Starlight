import type { EntryRef, SourceError } from "@starlight/contracts";
import { Effect } from "effect";
import type { LocatedDirectory } from "./projects.ts";

const EXTENSION = /(?<=.)(?:\.[^.\s]+)?$/;

const numbered = (name: string, copy: number) => (copy === 1 ? name : name.replace(EXTENSION, ` ${copy}$&`));

export const addFile = (
  destination: LocatedDirectory,
  name: string,
  content: Uint8Array,
  copy = 1,
): Effect.Effect<EntryRef, SourceError> => {
  const { driver, directory } = destination;
  return driver.writeNew(directory.id, numbered(name, copy), content).pipe(
    Effect.map(({ id }) => ({ source: directory.source, id })),
    Effect.catchTag("SourceError", (error) =>
      error.reason === "AlreadyExists" ? addFile(destination, name, content, copy + 1) : Effect.fail(error),
    ),
  );
};
