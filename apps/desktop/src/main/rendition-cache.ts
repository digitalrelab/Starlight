import { createHash } from "node:crypto";
import { mkdir, readFile, rm, utimes } from "node:fs/promises";
import { dirname, join } from "node:path";
import { listFiles } from "./list-files.ts";
import { replaceFile } from "./replace-file.ts";

type Bytes = Uint8Array<ArrayBuffer>;

const store = async (path: string, bytes: Bytes) => {
  await mkdir(dirname(path), { recursive: true });
  await replaceFile(path, bytes);
};

export const createRenditionCache = (directory: string, limitBytes: number) => {
  const pending = new Map<string, Promise<Bytes | null>>();

  const pathOf = (identity: string) => {
    const hash = createHash("sha256").update(identity).digest("hex");
    return join(directory, hash.slice(0, 2), hash.slice(2));
  };

  const read = async (path: string): Promise<Bytes | null> => {
    try {
      const bytes = await readFile(path);
      const now = new Date();
      void utimes(path, now, now).catch(() => undefined);
      return bytes;
    } catch {
      return null;
    }
  };

  const produce = async (path: string, create: () => Promise<Bytes | null>) => {
    const cached = await read(path);
    if (cached) return cached;
    const created = await create();
    if (created) await store(path, created).catch(() => undefined);
    return created;
  };

  return {
    resolve: (identity: string, create: () => Promise<Bytes | null>) => {
      const path = pathOf(identity);
      const inflight = pending.get(path);
      if (inflight) return inflight;
      const task = produce(path, create).finally(() => pending.delete(path));
      pending.set(path, task);
      return task;
    },
    prune: async () => {
      let total = 0;
      const evicted = (await listFiles(directory))
        .sort((a, b) => b.modifiedAt - a.modifiedAt)
        .filter((file) => (total += file.size) > limitBytes);
      await Promise.allSettled(evicted.map((file) => rm(file.path, { force: true })));
    },
    clear: () => rm(directory, { recursive: true, force: true }),
  };
};

export type RenditionCache = ReturnType<typeof createRenditionCache>;
