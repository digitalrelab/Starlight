import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { Effect } from "effect";
import { readRange } from "#adapters/fs/read-range.ts";
import { FILE_LIMIT } from "./limits.ts";

const COUNTED_LIMIT = 16 * 1024 * 1024;
const BINARY_SAMPLE = 8000;
const READ_CONCURRENCY = 8;
const NEWLINE = 10;

interface NewFile {
  readonly path: string;
  readonly size: number;
}

const read = async (path: string) => {
  const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const file = await handle.stat();
    if (!file.isFile() || file.size > FILE_LIMIT) return null;
    const content = await readRange(handle, 0, file.size);
    return content.subarray(0, BINARY_SAMPLE).includes(0) ? null : content;
  } finally {
    await handle.close();
  }
};

export const readNewFile = (path: string) => Effect.promise(() => read(path).catch(() => null));

const countLines = (content: Uint8Array) => {
  let lines = 0;
  for (let end = content.indexOf(NEWLINE); end !== -1; end = content.indexOf(NEWLINE, end + 1)) lines += 1;
  return content.length > 0 && content.at(-1) !== NEWLINE ? lines + 1 : lines;
};

export const countNewFiles = Effect.fnUntraced(function* (files: ReadonlyArray<NewFile>) {
  const countable = files.filter(({ size }) => size <= FILE_LIMIT);
  const chosen: Array<NewFile> = [];
  let remaining = COUNTED_LIMIT;
  for (const file of countable) {
    if (file.size > remaining) break;
    remaining -= file.size;
    chosen.push(file);
  }
  const counts = yield* Effect.forEach(
    chosen,
    ({ path }) => Effect.map(readNewFile(path), (content) => [path, content && countLines(content)] as const),
    { concurrency: READ_CONCURRENCY },
  );
  return { counts: new Map(counts), partial: chosen.length < countable.length };
});
