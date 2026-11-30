import { type EntryId, LocalSource, SourceError } from "@starlight/contracts";
import { Effect } from "effect";

const REASONS: Readonly<Record<string, SourceError["reason"]>> = {
  ENOENT: "NotFound",
  ENOTDIR: "NotFound",
  EEXIST: "AlreadyExists",
  EACCES: "PermissionDenied",
  EPERM: "PermissionDenied",
  EROFS: "ReadOnly",
  ENAMETOOLONG: "NameTooLong",
  ENOSPC: "DiskFull",
  EIO: "DiskFailed",
  ENXIO: "DiskFailed",
  EXDEV: "DifferentDisk",
};

export const sourceError = (id: EntryId, reason: SourceError["reason"], detail: string) =>
  new SourceError({ entry: { source: LocalSource, id }, reason, detail });

export const toSourceError = (id: EntryId) => (cause: unknown) => {
  const code = (cause as NodeJS.ErrnoException | undefined)?.code;
  return sourceError(
    id,
    (code && REASONS[code]) || "Unknown",
    cause instanceof Error ? cause.message : String(cause),
  );
};

export const attempt = <A>(id: EntryId, task: (signal: AbortSignal) => Promise<A>) =>
  Effect.tryPromise({ try: task, catch: toSourceError(id) });
