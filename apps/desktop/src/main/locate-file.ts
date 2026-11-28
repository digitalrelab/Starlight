import { readdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { sourceKeyOf } from "@starlight/host/source-key";
import type { LocalFile } from "./local-files.ts";

const EXACT = { bigint: true } as const;
const LOCATED_LIMIT = 4096;

type Location = Pick<LocalFile, "path" | "sourceKey">;

interface Located extends Location {
  readonly size: number;
}

const located = new Map<string, Location>();
const searches = new Map<string, Promise<Located>>();

const inspect = async (path: string): Promise<Located> => {
  const stats = await stat(path, EXACT);
  return { path, sourceKey: sourceKeyOf(stats), size: Number(stats.size) };
};

const inspectIfPresent = (path: string) => inspect(path).catch(() => undefined);

const search = async (claim: string, { path, sourceKey }: Location) => {
  const folder = dirname(path);
  const names = await readdir(folder);
  const files = await Promise.all(names.map((name) => inspectIfPresent(join(folder, name))));
  const found = files.find((file) => file?.sourceKey === sourceKey) ?? (await inspect(path));
  located.set(claim, found);
  if (located.size > LOCATED_LIMIT) located.delete(located.keys().next().value as string);
  return found;
};

export const locateFile = async (file: Location) => {
  const claim = `${file.sourceKey}:${file.path}`;
  const expected = located.get(claim) ?? file;
  const found = await inspectIfPresent(expected.path);
  if (found?.sourceKey === expected.sourceKey) return found;
  const running = searches.get(claim) ?? search(claim, file).finally(() => searches.delete(claim));
  searches.set(claim, running);
  return running;
};
