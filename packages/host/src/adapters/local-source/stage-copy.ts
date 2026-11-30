import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { open, rm } from "node:fs/promises";
import { join } from "node:path";
import { EntryId } from "@starlight/contracts";
import type { SourceDriver } from "@starlight/core";
import { Effect } from "effect";
import { toSourceError } from "./source-error.ts";

const REPORT_INTERVAL_MS = 200;

async function* readReporting(path: string, signal: AbortSignal, report: (copied: number) => void) {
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

export const stageCopy: SourceDriver["stageCopy"] = (from, parent, report) => {
  const staged = EntryId.make(join(parent, `Starlight copy ${randomUUID()}.partial`));
  return Effect.acquireRelease(
    Effect.tryPromise({ try: () => open(staged, "wx"), catch: toSourceError(parent) }),
    (handle) =>
      Effect.ignore(Effect.tryPromise(() => handle.close().finally(() => rm(staged, { force: true })))),
  ).pipe(
    Effect.flatMap((handle) =>
      Effect.tryPromise({
        try: async (signal) => {
          await handle.writeFile(readReporting(from, signal, report), { signal });
          await handle.sync();
        },
        catch: toSourceError(from),
      }),
    ),
    Effect.as(staged),
  );
};
