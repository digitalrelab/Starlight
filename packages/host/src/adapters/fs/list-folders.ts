import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { EntryId } from "@starlight/contracts";

export const listFolders = async (parent: string) => {
  const entries = await readdir(parent, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => ({ id: EntryId.make(join(parent, name)), name }));
};
