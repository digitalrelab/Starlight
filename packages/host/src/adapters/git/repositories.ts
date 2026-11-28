import { constants } from "node:fs";
import { lstat, open, realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { EntryId, type RepositoryHead, RepositoryId } from "@starlight/contracts";
import { type LocatedRepository, type RepositoryDriver, RepositoryFailed } from "@starlight/core";
import { Effect, Option } from "effect";
import { completeOutput } from "#adapters/command.ts";
import { isWithin } from "#adapters/local-source/is-within.ts";
import { kindOf } from "#adapters/local-source/kind-of.ts";
import { readRange } from "#adapters/local-source/read-range.ts";
import { parseChanges } from "./changes.ts";
import { findExecutable } from "./executable.ts";

const POINTER_LIMIT = 4096;
const SHORT_COMMIT = 7;
const EXECUTABLE_TTL = "1 minute";
const STATUS_LIMITS = { timeout: 30_000, maxBuffer: 64 * 1024 * 1024 };

const GIT_DIR = /^gitdir: (.+)$/;
const BRANCH = /^ref: refs\/heads\/(.+)$/;
const COMMIT = /^[0-9a-f]{40,64}$/;
const REFTABLE_BRANCH = ".invalid";

const STATUS = [
  "--no-optional-locks",
  "--literal-pathspecs",
  "-c",
  "core.fsmonitor=false",
  "status",
  "--porcelain=v2",
  "-z",
  "--no-renames",
  "--untracked-files=normal",
  "--ignore-submodules=dirty",
  "--",
];

const orUndefined = <A>(task: Promise<A>) => task.catch(() => undefined);

const readPointer = async (path: string) => {
  const handle = await open(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    if (!(await handle.stat()).isFile()) return undefined;
    return new TextDecoder().decode(await readRange(handle, 0, POINTER_LIMIT)).trim();
  } finally {
    await handle.close();
  }
};

const gitDirOf = async (root: string) => {
  const path = join(root, ".git");
  if ((await stat(path)).isDirectory()) return realpath(path);
  const pointer = GIT_DIR.exec((await readPointer(path)) ?? "")?.[1];
  return pointer === undefined ? undefined : realpath(resolve(root, pointer));
};

const inspect = async (root: string): Promise<LocatedRepository | undefined> => {
  const gitDir = await gitDirOf(root);
  if (gitDir === undefined) return undefined;
  const common = await orUndefined(readPointer(join(gitDir, "commondir")));
  const commonDir = common ? await realpath(resolve(gitDir, common)) : gitDir;
  if (!isWithin(commonDir, gitDir) || !(await readPointer(join(gitDir, "HEAD")))) return undefined;
  if (!(await stat(join(commonDir, "objects"))).isDirectory()) return undefined;
  const { ino, birthtimeNs } = await stat(commonDir, { bigint: true });
  return {
    id: RepositoryId.make(`${ino}:${birthtimeNs}:${commonDir}`),
    root: EntryId.make(root),
    gitDir: EntryId.make(gitDir),
    commonDir: EntryId.make(commonDir),
    state: [
      ...["HEAD", "index"].map((name) => join(gitDir, name)),
      ...["refs", "packed-refs", "reftable", "config", "info"].map((name) => join(commonDir, name)),
    ].map((path) => EntryId.make(path)),
  };
};

const locate = async (directory: string, accepts: (root: EntryId) => boolean) => {
  const home = await orUndefined(realpath(homedir()));
  for (let root = directory; ; root = dirname(root)) {
    if ((root !== home || root === directory) && accepts(EntryId.make(root))) {
      const found = await orUndefined(inspect(root));
      if (found) return found;
    }
    if (dirname(root) === root) return undefined;
  }
};

const headOf = async ({ gitDir }: LocatedRepository): Promise<RepositoryHead | null> => {
  const head = (await readPointer(join(gitDir, "HEAD"))) ?? "";
  const name = BRANCH.exec(head)?.[1];
  if (name !== undefined) return name === REFTABLE_BRANCH ? null : { _tag: "Branch", name };
  return COMMIT.test(head) ? { _tag: "Commit", id: head.slice(0, SHORT_COMMIT) } : null;
};

const kindAt = (path: string) =>
  orUndefined(lstat(path, { bigint: true })).then((s) => (s ? kindOf(s) : null));

export const makeGitRepositories: Effect.Effect<RepositoryDriver> = Effect.gen(function* () {
  const git = yield* Effect.cachedWithTTL(findExecutable, EXECUTABLE_TTL);

  return {
    find: (directory, accepts) =>
      Effect.map(
        Effect.promise(() => locate(directory, accepts)),
        Option.fromNullishOr,
      ),
    head: (repository) => Effect.promise(() => headOf(repository).catch(() => null)),
    changes: Effect.fnUntraced(function* ({ id, root, gitDir }, scope, limit) {
      const executable = yield* git;
      if (Option.isNone(executable))
        return yield* new RepositoryFailed({ message: "Git isn’t installed. Set it up in Settings › Git." });
      const current = yield* Effect.promise(() => orUndefined(inspect(root)));
      if (current?.id !== id || current.gitDir !== gitDir)
        return yield* new RepositoryFailed({ message: "This repository was moved, replaced or deleted." });
      const output = yield* completeOutput(
        executable.value,
        [`--git-dir=${gitDir}`, `--work-tree=${root}`, ...STATUS, scope],
        STATUS_LIMITS,
      ).pipe(
        Effect.mapError(
          ({ message }) =>
            new RepositoryFailed({ message: message || "Git couldn’t check this repository." }),
        ),
      );
      const found = parseChanges(output);
      const changes = yield* Effect.forEach(
        found.slice(0, limit),
        ([path, type]) => {
          const target = resolve(root, path);
          return Effect.map(
            Effect.promise(() => kindAt(target)),
            (kind) => ({ id: EntryId.make(target), path, type, kind }),
          );
        },
        { concurrency: "unbounded" },
      );
      return { total: found.length, changes };
    }),
  };
});
