import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { cp, mkdir, open, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { EntryId } from "@starlight/contracts";
import type { SourceDriver } from "@starlight/core";
import { Effect } from "effect";
import { attempt } from "./source-error.ts";

const REPORT_INTERVAL_MS = 200;

async function* readWithProgress(path: string, signal: AbortSignal, report: (copied: number) => void) {
  let copied = 0;
  let reportedAt = 0;
  for await (const chunk of createReadStream(path, { signal })) {
    yield chunk;
    copied += chunk.length;
    const now = performance.now();
    if (now - reportedAt < REPORT_INTERVAL_MS) continue;
    reportedAt = now;
    report(copied);
  }
}

const stageFile = (from: EntryId, parent: EntryId, staged: EntryId, report: (copied: number) => void) =>
  Effect.acquireRelease(
    attempt(parent, () => open(staged, "wx")),
    (handle) =>
      Effect.ignore(Effect.tryPromise(() => handle.close().finally(() => rm(staged, { force: true })))),
  ).pipe(
    Effect.flatMap((handle) =>
      attempt(from, async (signal) => {
        await handle.writeFile(readWithProgress(from, signal, report), { signal });
        await handle.sync();
      }),
    ),
  );

const stageDirectory = (from: EntryId, parent: EntryId, staged: EntryId) =>
  Effect.acquireRelease(
    attempt(parent, () => mkdir(staged)),
    () => Effect.ignore(Effect.tryPromise(() => rm(staged, { recursive: true, force: true }))),
  ).pipe(
    Effect.flatMap(() => attempt(from, () => cp(from, staged, { recursive: true, verbatimSymlinks: true }))),
  );

export const stageCopy: SourceDriver["stageCopy"] = (from, parent, report) => {
  const staged = EntryId.make(join(parent, `Starlight copy ${randomUUID()}.partial`));
  return attempt(from, () => stat(from)).pipe(
    Effect.flatMap((stats) =>
      stats.isDirectory() ? stageDirectory(from, parent, staged) : stageFile(from, parent, staged, report),
    ),
    Effect.as(staged),
  );
};
