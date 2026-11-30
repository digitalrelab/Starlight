import { randomUUID } from "node:crypto";
import type { BigIntStats } from "node:fs";
import {
  lstat,
  mkdir,
  open,
  readdir,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, parse, relative, resolve, sep } from "node:path";
import { getEventsSince, subscribe, writeSnapshot } from "@parcel/watcher";
import { type CreatableKind, EntryId, type SourceKey } from "@starlight/contracts";
import {
  resync,
  type SourceChange,
  type SourceCrumb,
  type SourceDriver,
  type SourceEntry,
} from "@starlight/core";
import { Effect, Schema } from "effect";
import type { Desktop } from "#adapters/desktop.ts";
import { isWithin } from "#adapters/fs/is-within.ts";
import { kindOf } from "#adapters/fs/kind-of.ts";
import { readRange } from "#adapters/fs/read-range.ts";
import { makeExtractors } from "./extractors.ts";
import { includesAlias } from "./name-aliases.ts";
import { sourceKeyOf } from "#source-key.ts";
import { attempt, sourceError, toSourceError } from "./source-error.ts";
import { stageCopy } from "./stage-copy.ts";

const EXACT = { bigint: true } as const;
const NS_PER_SECOND = 1_000_000_000n;
const NS_PER_MS = 1_000_000;
const STARTUP_VOLUME = "/private/var";

const msOf = (ns: bigint) => Number(ns / NS_PER_SECOND) * 1000 + Number(ns % NS_PER_SECOND) / NS_PER_MS;

const toEntry = (path: string, s: BigIntStats): SourceEntry => {
  const name = basename(path) || path;
  return {
    id: EntryId.make(path),
    key: sourceKeyOf(s),
    name,
    kind: kindOf(s),
    size: Number(s.size),
    createdAt: msOf(s.birthtimeNs),
    modifiedAt: msOf(s.mtimeNs),
    hidden: name.startsWith("."),
  };
};

const trailNames = (root: string, id: string) =>
  relative(root, id)
    .split(sep)
    .filter((name) => name !== "");

const namesOf = (id: string) => trailNames(parse(id).root, id);

const trail = (root: string, id: string): ReadonlyArray<SourceCrumb> => {
  let path = root;
  return trailNames(root, id).map((name) => {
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
    return await handle.stat(EXACT);
  } finally {
    await handle.close();
  }
};

const readStart = async (path: string, limit: number) => {
  const handle = await open(path, "r");
  try {
    const { size } = await handle.stat();
    return await readRange(handle, 0, Math.min(limit, size));
  } finally {
    await handle.close();
  }
};

const writeNew = async (path: string, content: Uint8Array) => {
  const handle = await open(path, "wx");
  try {
    await handle.writeFile(content);
    return await handle.stat(EXACT);
  } catch (error) {
    await rm(path, { force: true });
    throw error;
  } finally {
    await handle.close();
  }
};

const placeNew = async (staged: string, path: string) => {
  await writeNew(path, new Uint8Array());
  try {
    await rename(staged, path);
  } catch (error) {
    await rm(path, { force: true });
    throw error;
  }
  return stat(path, EXACT);
};

const createNew = async (path: string, kind: CreatableKind) => {
  if (kind === "file") return writeNew(path, new Uint8Array());
  await mkdir(path);
  return stat(path, EXACT);
};

const lstatIfPresent = (path: string) =>
  lstat(path, EXACT).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return undefined;
    throw error;
  });

const destinationOf = async (path: string): Promise<string> => {
  if (!isAbsolute(path)) throw new Error(`Not a full path: ${path}`);
  if (await lstatIfPresent(path)) return realpath(path);
  return join(await destinationOf(dirname(path)), basename(path));
};

const ensureKey = (id: EntryId, key: SourceKey) =>
  attempt(id, () => lstat(id, EXACT)).pipe(
    Effect.filterOrFail(
      (s) => sourceKeyOf(s) === key,
      () => sourceError(id, "Replaced", `Replaced: ${id}`),
    ),
  );

const foldCase = (name: string) => name.normalize().toLowerCase();

const isTaken = async (id: EntryId, key: SourceKey, target: EntryId) => {
  const found = await lstatIfPresent(target);
  if (!found) return false;
  if (dirname(target) !== dirname(id) || sourceKeyOf(found) !== key) return true;
  if (found.nlink === 1n) return false;
  const others = (await readdir(dirname(id))).filter((name) => name !== basename(id));
  return others.some((name) => foldCase(name) === foldCase(basename(target)));
};

const changed = (root: string, paths: ReadonlyArray<string>): SourceChange => ({
  _tag: "Changed",
  directories: [...new Set(paths.flatMap((path) => [dirname(path), path]))]
    .filter((path) => isWithin(root, path))
    .map((path) => EntryId.make(path)),
});

const Token = Schema.fromJsonString(Schema.Struct({ identity: Schema.String, snapshot: Schema.String }));
const encodeToken = Schema.encodeSync(Token);
const decodeToken = Schema.decodeUnknownSync(Token);

const historyIdentityOf = async (root: string) => {
  const [{ dev, ino, birthtimeMs }, startup] = await Promise.all([stat(root), stat(STARTUP_VOLUME)]);
  if (dev !== startup.dev) throw new Error(`No reliable file history: ${root}`);
  return `${ino}:${birthtimeMs}`;
};

const withSnapshot = async <A>(use: (path: string) => Promise<A>) => {
  const path = join(tmpdir(), `starlight-snapshot-${randomUUID()}`);
  try {
    return await use(path);
  } finally {
    await rm(path, { force: true });
  }
};

const checkpoint = (root: EntryId) =>
  attempt(root, async () =>
    encodeToken({
      identity: await historyIdentityOf(root),
      snapshot: await withSnapshot(async (path) => {
        await writeSnapshot(root, path);
        return readFile(path, "utf8");
      }),
    }),
  );

const changesSince = (root: EntryId, token: string) =>
  Effect.tryPromise(async () => {
    const { identity, snapshot } = decodeToken(token);
    if (identity !== (await historyIdentityOf(root))) return resync;
    const events = await withSnapshot(async (path) => {
      await writeFile(path, snapshot);
      return getEventsSince(root, path);
    });
    return changed(
      root,
      events.map((event) => event.path),
    );
  }).pipe(Effect.orElseSucceed(() => resync));

const watch = (root: EntryId, onChange: (change: SourceChange) => void) =>
  Effect.acquireRelease(
    Effect.tryPromise({
      try: () =>
        subscribe(root, (error, events) =>
          onChange(
            error
              ? resync
              : changed(
                  root,
                  events.map((event) => event.path),
                ),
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
    destinationOf: (id) =>
      Effect.map(
        attempt(id, () => destinationOf(id)),
        (path) => EntryId.make(path),
      ),
    contains: isWithin,
    parent: (id) => EntryId.make(dirname(id)),
    resolve: (directory, path) => EntryId.make(resolve(directory, path)),
    relative: (directory, id) => relative(directory, id).split(sep).join("/") || ".",
    isFullPath: isAbsolute,
    names: namesOf,
    passesThrough: (id, names) => includesAlias(namesOf(id), names),
    trailNames,
    trail,
    stat: (id) =>
      Effect.tryPromise({ try: () => stat(id, EXACT), catch: toSourceError(id) }).pipe(
        Effect.map((s) => toEntry(id, s)),
      ),
    list: (id) =>
      Effect.tryPromise({
        try: async () => {
          const names = await readdir(id);
          const entries = await Promise.all(
            names.map((name) => {
              const path = join(id, name);
              return lstat(path, EXACT).then(
                (s) => toEntry(path, s),
                () => undefined,
              );
            }),
          );
          return entries.filter((entry) => entry !== undefined);
        },
        catch: toSourceError(id),
      }),
    listFolders: (id) =>
      Effect.tryPromise({
        try: async () => {
          const entries = await readdir(id, { withFileTypes: true });
          return entries
            .filter((entry) => entry.isDirectory())
            .map(({ name }) => ({ id: EntryId.make(join(id, name)), name }));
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
    writeNew: (parent, name, content) => {
      const id = EntryId.make(join(parent, name));
      return attempt(id, () => writeNew(id, content)).pipe(Effect.map((s) => toEntry(id, s)));
    },
    stageCopy,
    placeNew: (staged, parent, name) => {
      const id = EntryId.make(join(parent, name));
      return attempt(id, () => placeNew(staged, id)).pipe(Effect.map((s) => toEntry(id, s)));
    },
    move: (id, key, target) =>
      ensureKey(id, key).pipe(
        Effect.andThen(attempt(target, () => isTaken(id, key, target))),
        Effect.filterOrFail(
          (taken) => !taken,
          () => sourceError(target, "AlreadyExists", `Already exists: ${target}`),
        ),
        Effect.andThen(attempt(target, () => rename(id, target))),
        Effect.andThen(attempt(target, () => lstat(target, EXACT))),
        Effect.map((s) => toEntry(target, s)),
      ),
    trash: (id, key) =>
      ensureKey(id, key).pipe(
        Effect.andThen(
          desktop.trash(id).pipe(Effect.mapError(({ message }) => sourceError(id, "Unknown", message))),
        ),
      ),
    watch,
    checkpoint,
    changesSince,
    extractors: makeExtractors(desktop),
    sample: ({ id }) => desktop.sample(id),
  };
};
