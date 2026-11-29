import { constants } from "node:fs";
import { lstat, open, realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { EntryId, type GitSetting, type RepositoryHead, RepositoryId } from "@starlight/contracts";
import {
  type LocatedRepository,
  type RepositoryDriver,
  RepositoryFailed,
  SettingsBlocked,
} from "@starlight/core";
import { Effect, Option } from "effect";
import { completeOutput } from "#adapters/command.ts";
import { isWithin } from "#adapters/fs/is-within.ts";
import { kindOf } from "#adapters/fs/kind-of.ts";
import { readRange } from "#adapters/fs/read-range.ts";
import { parseChanges } from "./changes.ts";
import { findExecutable } from "./executable.ts";
import { LIST_SETTINGS, unsafeSettings } from "./settings.ts";

const POINTER_LIMIT = 4096;
const SHORT_COMMIT = 7;
const EXECUTABLE_TTL = "1 minute";
const GIT_LIMITS = { timeout: 30_000, maxBuffer: 64 * 1024 * 1024 };

const GIT_DIR = /^gitdir: (.+)$/;
const BRANCH = /^ref: refs\/heads\/(.+)$/;
const COMMIT = /^[0-9a-f]{40,64}$/;
const REFTABLE_BRANCH = ".invalid";

const SAFE = [
  "--no-optional-locks",
  "--literal-pathspecs",
  "-c",
  "core.fsmonitor=false",
  "-c",
  "core.hooksPath=/dev/null",
];
const STATUS = [
  "status",
  "--porcelain=v2",
  "-z",
  "--no-renames",
  "--untracked-files=normal",
  "--ignore-submodules=dirty",
];
const PATCH = [
  "--no-ext-diff",
  "--no-textconv",
  "--no-color",
  "--submodule=short",
  "--ignore-submodules=dirty",
];
const DIFF = ["diff", ...PATCH, "HEAD"];
const SHOW = ["show", "--format=", "--no-show-signature", "--diff-merges=first-parent", ...PATCH];
const FIELD = "\x1f";
const LOG = ["log", "--no-show-signature", "--no-patch", "--no-color", "--format=%h%x1f%an%x1f%aI%x1f%s"];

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
  const entry = await stat(path, { throwIfNoEntry: false });
  if (!entry) return undefined;
  if (entry.isDirectory()) return realpath(path);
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
    metadata: [
      ...["HEAD", "index", "config.worktree"].map((name) => join(gitDir, name)),
      ...["refs", "packed-refs", "reftable", "config", "info"].map((name) => join(commonDir, name)),
    ].map((path) => EntryId.make(path)),
  };
};

const locate = async (directory: string, home: string | undefined, accepts: (root: EntryId) => boolean) => {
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

const entryAt = async (path: string) => {
  const kind = kindOf(await lstat(path, { bigint: true }));
  return { id: EntryId.make(kind === "symlink" ? path : await realpath(path)), kind };
};

export const makeGitRepositories: Effect.Effect<RepositoryDriver> = Effect.gen(function* () {
  const git = yield* Effect.cachedWithTTL(findExecutable, EXECUTABLE_TTL);
  const home = yield* Effect.promise(() => orUndefined(realpath(homedir())));

  const run = Effect.fnUntraced(function* (
    { id, root, gitDir }: LocatedRepository,
    allowed: ReadonlyArray<GitSetting>,
    args: ReadonlyArray<string>,
    path: EntryId,
  ) {
    const executable = yield* git;
    if (Option.isNone(executable))
      return yield* new RepositoryFailed({
        message: "Git isn’t installed. Set it up in Settings › Connections.",
      });
    const current = yield* Effect.promise(() => orUndefined(inspect(root)));
    if (current?.id !== id || current.gitDir !== gitDir)
      return yield* new RepositoryFailed({ message: "This repository was moved, replaced or deleted." });
    const invoke = (...command: ReadonlyArray<string>) =>
      completeOutput(
        executable.value,
        [`--git-dir=${gitDir}`, `--work-tree=${root}`, ...SAFE, ...command],
        GIT_LIMITS,
      ).pipe(
        Effect.mapError(
          ({ message }) => new RepositoryFailed({ message: message || "Git couldn’t read this repository." }),
        ),
      );
    const settings = unsafeSettings(yield* invoke(...LIST_SETTINGS)).filter(
      ({ key, value }) => !allowed.some((setting) => setting.key === key && setting.value === value),
    );
    if (settings.length > 0) return yield* new SettingsBlocked({ settings });
    return yield* invoke(...args, "--", ...(path === root ? [] : [path]));
  });

  return {
    find: (directory, accepts) =>
      Effect.map(
        Effect.promise(() => locate(directory, home, accepts)),
        Option.fromNullishOr,
      ),
    head: (repository) => Effect.promise(() => headOf(repository).catch(() => null)),
    changes: Effect.fnUntraced(function* (repository, allowed, scope, limit) {
      const found = parseChanges(yield* run(repository, allowed, STATUS, scope));
      const changes = yield* Effect.promise(() =>
        Promise.all(
          found.slice(0, limit).map(async ([path, type]) => ({
            path,
            type,
            entry: (await orUndefined(entryAt(resolve(repository.root, path)))) ?? null,
          })),
        ),
      );
      return { total: found.length, changes };
    }),
    diff: (repository, allowed, path, commit) =>
      run(repository, allowed, commit === null ? DIFF : [...SHOW, `${commit}^{commit}`], path),
    log: (repository, allowed, path, limit) =>
      Effect.map(run(repository, allowed, [...LOG, `--max-count=${limit}`], path), (output) =>
        output
          .split("\n")
          .filter((line) => line !== "")
          .map((line) => {
            const [id = "", author = "", date = "", ...subject] = line.split(FIELD);
            return { id, author, date, subject: subject.join(FIELD) };
          }),
      ),
  };
});
