import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { join } from "node:path";
import type { LineTotals } from "@starlight/contracts";
import { Effect } from "effect";
import { readRange } from "#adapters/fs/read-range.ts";
import { MAX_FILE_BYTES } from "./limits.ts";

const MAX_COUNTED_BYTES = 16 * 1024 * 1024;
const BINARY_SAMPLE = 8000;
const READ_CONCURRENCY = 8;
const NEWLINE = 10;

interface NewFile {
  readonly path: string;
  readonly size: number;
}

const { O_NOFOLLOW, O_NONBLOCK, O_RDONLY } = constants;

const read = async (path: string) => {
  if (!O_NOFOLLOW) return null;
  const handle = await open(path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
  try {
    const file = await handle.stat();
    if (!file.isFile() || file.size > MAX_FILE_BYTES) return null;
    const content = await readRange(handle, 0, file.size);
    return content.subarray(0, BINARY_SAMPLE).includes(0) ? null : content;
  } finally {
    await handle.close();
  }
};

export const readNewFile = (path: string) => Effect.promise(() => read(path).catch(() => null));

const countLines = (content: Uint8Array): LineTotals => {
  let added = content.length > 0 && content.at(-1) !== NEWLINE ? 1 : 0;
  for (let end = content.indexOf(NEWLINE); end !== -1; end = content.indexOf(NEWLINE, end + 1)) added += 1;
  return { added, removed: 0 };
};

export const countNewFiles = Effect.fnUntraced(function* (root: string, files: ReadonlyArray<NewFile>) {
  const countable = files.filter(({ size }) => size <= MAX_FILE_BYTES);
  const chosen: Array<NewFile> = [];
  let remaining = MAX_COUNTED_BYTES;
  for (const file of countable) {
    if (file.size > remaining) break;
    remaining -= file.size;
    chosen.push(file);
  }
  const counts = yield* Effect.forEach(
    chosen,
    ({ path }) =>
      Effect.map(readNewFile(join(root, path)), (content) => [path, content && countLines(content)] as const),
    { concurrency: READ_CONCURRENCY },
  );
  return { lineTotals: new Map(counts), partial: chosen.length < countable.length };
});
