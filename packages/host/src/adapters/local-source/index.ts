import type { Stats } from "node:fs";
import { lstat, mkdir, open, readdir, realpath, rename, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { subscribe } from "@parcel/watcher";
import { type CreatableKind, EntryId, type EntryKind } from "@starlight/contracts";
import type { SourceChange, SourceCrumb, SourceDriver, SourceEntry } from "@starlight/core";
import { Effect } from "effect";
import type { Desktop } from "#adapters/desktop.ts";
import { dimensionsExtractor, durationExtractor } from "./extractors.ts";
import { readRange } from "./read-range.ts";
import { sourceError, toSourceError } from "./source-error.ts";

const resync: SourceChange = { _tag: "Resync" };

const kindOf = (s: Stats): EntryKind =>
  s.isDirectory() ? "directory" : s.isFile() ? "file" : s.isSymbolicLink() ? "symlink" : "other";

const toEntry = (path: string, s: Stats): SourceEntry => {
  const name = basename(path) || path;
  return {
    id: EntryId.make(path),
    key: `${s.dev}:${s.ino}`,
    name,
    kind: kindOf(s),
    size: s.size,
    createdAt: s.birthtimeMs,
    modifiedAt: s.mtimeMs,
    hidden: name.startsWith("."),
  };
};

const isWithin = (root: string, candidate: string) => {
  const base = resolve(root);
  const target = resolve(candidate);
  return target === base || target.startsWith(base.endsWith(sep) ? base : base + sep);
};

const trail = (root: string, id: string): ReadonlyArray<SourceCrumb> => {
  let path = root;
  return relative(root, id)
    .split(sep)
    .filter((segment) => segment !== "")
    .map((name) => {
      path = join(path, name);
      return { id: EntryId.make(path), name };
    });
};

const writeInPlace = async (path: string, content: Uint8Array) => {
  const handle = await open(path, "r+");
  try {
    await handle.writeFile(content);
    await handle.truncate(content.byteLength);
    await handle.sync();
    return await handle.stat();
  } finally {
    await handle.close();
  }
};

const readStart = async (path: string, limit: number) => {
  const handle = await open(path, "r");
  try {
    return await readRange(handle, 0, limit);
  } finally {
    await handle.close();
  }
};

const createNew = async (path: string, kind: CreatableKind) => {
  await (kind === "directory" ? mkdir(path) : writeFile(path, "", { flag: "wx" }));
  return stat(path);
};

const lstatIfPresent = (path: string) =>
  lstat(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return undefined;
    throw error;
  });

const sameEntry = (a: Stats, b: Stats) => a.dev === b.dev && a.ino === b.ino;

const attempt = <A>(id: EntryId, task: () => Promise<A>) =>
  Effect.tryPromise({ try: task, catch: toSourceError(id) });

const staleDirectories = (paths: ReadonlyArray<string>) =>
  [...new Set(paths.flatMap((path) => [dirname(path), path]))].map((path) => EntryId.make(path));

const watch = (root: EntryId, onChange: (change: SourceChange) => void) =>
  Effect.acquireRelease(
    Effect.tryPromise({
      try: () =>
        subscribe(root, (error, events) =>
          onChange(
            error
              ? resync
              : { _tag: "Changed", directories: staleDirectories(events.map((event) => event.path)) },
          ),
        ),
      catch: toSourceError(root),
    }),
    (subscription) => Effect.ignore(Effect.tryPromise(() => subscription.unsubscribe())),
  ).pipe(Effect.asVoid);

export const makeLocalSource = (desktop: Desktop["Service"]): SourceDriver => {
  return {
    canonicalize: (id) =>
      Effect.tryPromise({ try: () => realpath(id), catch: toSourceError(id) }).pipe(
        Effect.map((path) => EntryId.make(path)),
      ),
    contains: isWithin,
    parent: (id) => EntryId.make(dirname(id)),
    resolve: (directory, path) => EntryId.make(resolve(directory, path)),
    relative: (directory, id) => relative(directory, id).split(sep).join("/") || ".",
    trail,
    stat: (id) =>
      Effect.tryPromise({ try: () => stat(id), catch: toSourceError(id) }).pipe(
        Effect.map((s) => toEntry(id, s)),
      ),
    list: (id) =>
      Effect.tryPromise({
        try: async () => {
          const names = await readdir(id);
          const entries = await Promise.all(
            names.map((name) => {
              const path = join(id, name);
              return lstat(path).then(
                (s) => toEntry(path, s),
                () => undefined,
              );
            }),
          );
          return entries.filter((entry) => entry !== undefined);
        },
        catch: toSourceError(id),
      }),
    read: (id, limit) => Effect.tryPromise({ try: () => readStart(id, limit), catch: toSourceError(id) }),
    write: (id, content) =>
      Effect.tryPromise({ try: () => writeInPlace(id, content), catch: toSourceError(id) }).pipe(
        Effect.map((s) => toEntry(id, s)),
      ),
    create: (parent, name, kind) => {
      const id = EntryId.make(join(parent, name));
      return Effect.tryPromise({ try: () => createNew(id, kind), catch: toSourceError(id) }).pipe(
        Effect.map((s) => toEntry(id, s)),
      );
    },
    rename: (id, name) => {
      const target = EntryId.make(join(dirname(id), name));
      return Effect.all([attempt(id, () => lstat(id)), attempt(target, () => lstatIfPresent(target))]).pipe(
        Effect.filterOrFail(
          ([entry, taken]) => taken === undefined || sameEntry(entry, taken),
          () => sourceError(target, "AlreadyExists", `Already exists: ${target}`),
        ),
        Effect.andThen(attempt(target, () => rename(id, target))),
        Effect.andThen(attempt(target, () => lstat(target))),
        Effect.map((s) => toEntry(target, s)),
      );
    },
    trash: (id) =>
      desktop.trash(id).pipe(Effect.mapError(({ message }) => sourceError(id, "Unknown", message))),
    watch,
    extractors: { dimensions: dimensionsExtractor, duration: durationExtractor },
    sample: (entry) => desktop.sample(entry.id),
  };
};
