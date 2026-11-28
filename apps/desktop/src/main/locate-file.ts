import { readdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { sourceKeyOf } from "@starlight/host/source-key";
import type { LocalFile } from "./local-files.ts";

const EXACT = { bigint: true } as const;
const RENAMED_LIMIT = 256;

type Identity = Pick<LocalFile, "path" | "sourceKey">;

const renamed = new Map<string, string>();

const remember = (key: string, path: string) => {
  renamed.delete(key);
  renamed.set(key, path);
  if (renamed.size > RENAMED_LIMIT) renamed.delete(renamed.keys().next().value as string);
};

const findAt = async (path: string, sourceKey: string) => {
  const found = await stat(path, EXACT).catch(() => undefined);
  return found && sourceKeyOf(found) === sourceKey ? { path, size: Number(found.size) } : undefined;
};

const findBeside = async ({ path, sourceKey }: Identity) => {
  const folder = dirname(path);
  const names = await readdir(folder).catch(() => []);
  const matches = await Promise.all(names.map((name) => findAt(join(folder, name), sourceKey)));
  return matches.find((match) => match !== undefined);
};

export const locateFile = async (file: Identity) => {
  const { path, sourceKey } = file;
  const known = await findAt(renamed.get(sourceKey) ?? path, sourceKey);
  if (known) return known;
  const moved = await findBeside(file);
  if (moved) remember(sourceKey, moved.path);
  return moved ?? { path, size: (await stat(path)).size };
};
