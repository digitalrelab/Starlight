import { constants } from "node:fs";
import { lstat, mkdir, open, realpath, rmdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import {
  baseName,
  EntryId,
  type GitSetting,
  type RepositoryHead,
  RepositoryId,
  type RepositorySettings,
} from "@starlight/contracts";
import {
  type LocatedRepository,
  type RepositoryDriver,
  RepositoryFailed,
  SettingsBlocked,
  type WorktreeBranch,
} from "@starlight/core";
import { Effect, Option } from "effect";
import { completeOutput, type OutputLimits } from "#adapters/command.ts";
import { asError } from "#adapters/error.ts";
import { isWithin } from "#adapters/fs/is-within.ts";
import { kindOf } from "#adapters/fs/kind-of.ts";
import { readRange } from "#adapters/fs/read-range.ts";
import { inPath, PATCH } from "./arguments.ts";
import { parseChanges } from "./changes.ts";
import { compare, compareFile } from "./compare.ts";
import { findExecutable } from "./executable.ts";
import { GIT_LIMITS } from "./limits.ts";
import { LIST_REFS, localRef, parseRefs, trunksIn } from "./refs.ts";
import type { RunGit } from "./run-git.ts";
import {
  isFilter,
  isSafe,
  LIST_SETTINGS,
  mergeSettings,
  unsafeSettings,
  withoutSettings,
} from "./settings.ts";

const POINTER_LIMIT = 4096;
const HEAD_LOG_LIMIT = 256 * 1024;
const SHORT_COMMIT = 7;
const SETTINGS_CONCURRENCY = 8;
const EXECUTABLE_TTL = "1 minute";
const FETCH_LIMITS = {
  ...GIT_LIMITS,
  timeout: 60_000,
  env: { GIT_TERMINAL_PROMPT: "0" },
};
const WORKTREE_LIMITS = { ...GIT_LIMITS, timeout: 600_000 };

const REPOSITORY_ID = /^\d+:\d+:([^]+)$/;
const GIT_DIR = /^gitdir: (.+)$/;
const BRANCH = /^ref: refs\/heads\/(.+)$/;
const COMMIT = /^[0-9a-f]{40,64}$/;
const SWITCHED = /\tcheckout: moving from (\S+) to (\S+)/g;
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
const DIFF = ["diff", ...PATCH, "HEAD"];
const SHOW = ["show", "--format=", "--no-show-signature", "--diff-merges=first-parent", ...PATCH];
const FIELD = "\x1f";
const LOG = ["log", "--no-show-signature", "--no-patch", "--no-color", "--format=%h%x1f%an%x1f%aI%x1f%s"];

const BASES = [...LIST_REFS, "--sort=-committerdate", "refs/heads", "refs/remotes"];
const REMOTE_BRANCH = /^refs\/remotes\/([^/]+)\/(.+)$/;
const FETCH = [
  "fetch",
  "--quiet",
  "--no-tags",
  "--no-write-fetch-head",
  "--no-recurse-submodules",
  "--no-auto-maintenance",
];
const ORIGIN_URL = ["ls-remote", "--get-url", "origin"];
const COMMITS = ["for-each-ref", "--format=%(refname)%00%(objectname)"];
const CHECKED_OUT = ["for-each-ref", "--format=%(HEAD)"];
const READ_SETTING = ["config", "--get", "--default", ""];
const UNREACHABLE = ["rev-list", "--max-count=1", "HEAD", "--not", "--branches", "--remotes"];

const remoteCopies = (branch: string) => `refs/remotes/**/${branch}`;

const orUndefined = <A>(task: Promise<A>) => task.catch(() => undefined);

const removeIfEmpty = (directory: string) => Effect.promise(() => orUndefined(rmdir(directory)));

const readText = async (path: string, limit: number, from: "start" | "end") => {
  const handle = await open(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const file = await handle.stat();
    if (!file.isFile()) return undefined;
    const length = Math.min(file.size, limit);
    const offset = from === "start" ? 0 : file.size - length;
    return new TextDecoder().decode(await readRange(handle, offset, length));
  } finally {
    await handle.close();
  }
};

const readPointer = async (path: string) => (await readText(path, POINTER_LIMIT, "start"))?.trim();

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

const describeSettings = (
  repositoryId: RepositoryId,
  settings: ReadonlyArray<GitSetting>,
  allowed: boolean,
): RepositorySettings => {
  const commonDir = REPOSITORY_ID.exec(repositoryId)?.[1] ?? repositoryId;
  const folder = basename(commonDir) === ".git" ? dirname(commonDir) : commonDir;
  return { repositoryId, name: basename(folder), folder, settings, allowed };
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

const recentBranchesOf = async ({ gitDir }: LocatedRepository) => {
  const headLog = (await readText(join(gitDir, "logs", "HEAD"), HEAD_LOG_LIMIT, "end")) ?? "";
  const oldestFirst = [...headLog.matchAll(SWITCHED)].flatMap((switched) => switched.slice(1));
  return [...new Set(oldestFirst.reverse())].filter((name) => !COMMIT.test(name));
};

const entryAt = async (path: string) => {
  const kind = kindOf(await lstat(path, { bigint: true }));
  return { id: EntryId.make(kind === "symlink" ? path : await realpath(path)), kind };
};

export const makeGitRepositories = Effect.fnUntraced(function* (
  worktrees: string,
): Effect.fn.Return<RepositoryDriver> {
  const git = yield* Effect.cachedWithTTL(findExecutable, EXECUTABLE_TTL);
  const home = yield* Effect.promise(() => orUndefined(realpath(homedir())));

  const blocked = new Map<EntryId, LocatedRepository>();

  const inspectSettings = Effect.fnUntraced(function* ({ id, root, gitDir }: LocatedRepository) {
    const executable = yield* git;
    if (Option.isNone(executable))
      return yield* new RepositoryFailed({
        message: "Git isn’t installed. Set it up in Settings › Git.",
      });
    const current = yield* Effect.promise(() => orUndefined(inspect(root)));
    if (current?.id !== id || current.gitDir !== gitDir)
      return yield* new RepositoryFailed({ message: "This repository was moved, replaced or deleted." });
    const invoke: RunGit = (args, limits = GIT_LIMITS) =>
      completeOutput(
        executable.value,
        [`--git-dir=${gitDir}`, `--work-tree=${root}`, ...SAFE, ...args],
        limits,
      ).pipe(
        Effect.mapError(
          ({ message }) => new RepositoryFailed({ message: message || "Git couldn’t read this repository." }),
        ),
      );
    return { invoke, unsafe: unsafeSettings(yield* invoke(LIST_SETTINGS)) };
  });

  const prepare = Effect.fnUntraced(function* (
    repository: LocatedRepository,
    allowed: ReadonlyArray<GitSetting>,
    matters: (setting: GitSetting) => boolean = () => true,
  ) {
    const { invoke, unsafe } = yield* inspectSettings(repository);
    if (withoutSettings(unsafe, allowed).some(matters)) {
      blocked.set(repository.gitDir, repository);
      return yield* new SettingsBlocked();
    }
    return invoke;
  });

  const run = (
    repository: LocatedRepository,
    allowed: ReadonlyArray<GitSetting>,
    args: ReadonlyArray<string>,
    limits?: OutputLimits,
  ) => Effect.flatMap(prepare(repository, allowed), (git) => git(args, limits));

  const runWithoutFiles = (
    repository: LocatedRepository,
    allowed: ReadonlyArray<GitSetting>,
    args: ReadonlyArray<string>,
    limits?: OutputLimits,
  ) =>
    Effect.flatMap(
      prepare(repository, allowed, (setting) => !isFilter(setting)),
      (git) => git(args, limits),
    );

  const commitsAt = (
    repository: LocatedRepository,
    allowed: ReadonlyArray<GitSetting>,
    refs: ReadonlyArray<string>,
  ) =>
    Effect.map(
      runWithoutFiles(repository, allowed, [...COMMITS, ...refs]),
      (output) =>
        new Map(
          output.split("\n").flatMap((line) => {
            const [name, commit] = line.split("\0");
            return name !== undefined && commit !== undefined ? [[name, commit] as const] : [];
          }),
        ),
    );

  const commitAt = (repository: LocatedRepository, allowed: ReadonlyArray<GitSetting>, ref: string) =>
    Effect.map(commitsAt(repository, allowed, [ref]), (commits) => commits.get(ref));

  const hasRefs = (
    repository: LocatedRepository,
    allowed: ReadonlyArray<GitSetting>,
    patterns: ReadonlyArray<string>,
  ) =>
    Effect.map(
      runWithoutFiles(repository, allowed, ["for-each-ref", "--count=1", "--format=%(refname)", ...patterns]),
      (output) => output !== "",
    );

  const deleteUnusedBranch = (
    repository: LocatedRepository,
    allowed: ReadonlyArray<GitSetting>,
    { branch, start }: WorktreeBranch,
  ) =>
    commitAt(repository, allowed, localRef(branch)).pipe(
      Effect.flatMap((tip) =>
        tip === start ? runWithoutFiles(repository, allowed, ["branch", "-D", "--", branch]) : Effect.void,
      ),
      Effect.ignore,
    );

  return {
    listSettings: Effect.fnUntraced(function* (allowed) {
      const found = yield* Effect.forEach(
        blocked.values(),
        (repository) =>
          inspectSettings(repository).pipe(
            Effect.map(({ unsafe }) => withoutSettings(unsafe, allowed.get(repository.id) ?? [])),
            Effect.orElseSucceed((): ReadonlyArray<GitSetting> => []),
            Effect.map((settings) => ({ id: repository.id, settings })),
          ),
        { concurrency: SETTINGS_CONCURRENCY },
      );
      const waiting = Map.groupBy(found, ({ id }) => id);
      return [
        ...Array.from(waiting, ([id, each]) =>
          describeSettings(id, mergeSettings(each.flatMap(({ settings }) => settings)), false),
        ),
        ...Array.from(allowed, ([id, settings]) =>
          describeSettings(
            id,
            settings.filter((setting) => !isSafe(setting)),
            true,
          ),
        ),
      ].filter(({ settings }) => settings.length > 0);
    }),
    find: (directory, accepts) =>
      Effect.map(
        Effect.promise(() => locate(directory, home, accepts)),
        Option.fromNullishOr,
      ),
    head: (repository) => Effect.promise(() => headOf(repository).catch(() => null)),
    recentBranches: (repository) => Effect.promise(() => recentBranchesOf(repository).catch(() => [])),
    remoteUrl: (repository, allowed) =>
      Effect.map(runWithoutFiles(repository, allowed, ORIGIN_URL), (output) => output.trim()),
    branchTips: (repository, allowed, branches) =>
      Effect.map(
        commitsAt(repository, allowed, branches.map(localRef)),
        (commits) => new Map([...commits].map(([ref, commit]) => [baseName(ref), commit])),
      ),
    changes: Effect.fnUntraced(function* (repository, allowed, scope, limit) {
      const found = parseChanges(yield* run(repository, allowed, [...STATUS, ...inPath(repository, scope)]));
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
      run(repository, allowed, [
        ...(commit === null ? DIFF : [...SHOW, `${commit}^{commit}`]),
        ...inPath(repository, path),
      ]),
    compare: (repository, allowed, scope, history, limit) =>
      Effect.flatMap(prepare(repository, allowed), (git) => compare(git, repository, scope, history, limit)),
    compareFile: (repository, allowed, file, from) =>
      Effect.flatMap(prepare(repository, allowed), (git) => compareFile(git, repository, file, from)),
    log: (repository, allowed, path, limit) =>
      Effect.map(
        runWithoutFiles(repository, allowed, [...LOG, `--max-count=${limit}`, ...inPath(repository, path)]),
        (output) =>
          output
            .split("\n")
            .filter((line) => line !== "")
            .map((line) => {
              const [id = "", author = "", date = "", ...subject] = line.split(FIELD);
              return { id, author, date, subject: subject.join(FIELD) };
            }),
      ),
    bases: Effect.fnUntraced(function* (repository, allowed) {
      const refs = parseRefs(yield* runWithoutFiles(repository, allowed, BASES));
      const bases = refs.flatMap(({ name, target }) => (target === "" ? [name] : []));
      const head = yield* Effect.promise(() => headOf(repository).catch(() => null));
      const recommended = [
        ...trunksIn(refs),
        head?._tag === "Branch" ? localRef(head.name) : undefined,
        bases[0],
      ].find((base) => base !== undefined && bases.includes(base));
      return recommended === undefined ? Option.none() : Option.some({ bases, recommended });
    }),
    updateBase: (repository, allowed, base) => {
      const [, remote, branch] = REMOTE_BRANCH.exec(base) ?? [];
      if (remote === undefined || branch === undefined) return Effect.void;
      const fetch = [...FETCH, "--", remote, `+refs/heads/${branch}:${base}`];
      return runWithoutFiles(repository, allowed, fetch, FETCH_LIMITS).pipe(
        Effect.catchTag("RepositoryFailed", ({ message }) =>
          Effect.andThen(
            Effect.logWarning(`Fetching ${base} failed: ${message}`),
            new RepositoryFailed({
              message: `Couldn’t get the latest ${remote}/${branch}. Check your connection and try again, or start a new chat from a local branch.`,
            }),
          ),
        ),
      );
    },
    addWorktree: Effect.fnUntraced(function* (repository, allowed, { id, branch, base }) {
      const start = yield* commitAt(repository, allowed, base);
      if (start === undefined)
        return yield* new RepositoryFailed({
          message: `Couldn’t find ${baseName(base)}. Start a new chat from another branch.`,
        });
      const parent = yield* Effect.tryPromise({
        try: async () => {
          const path = join(worktrees, id);
          await mkdir(path, { recursive: true });
          return realpath(path);
        },
        catch: (cause) => new RepositoryFailed({ message: asError(cause).message }),
      });
      const folder = join(parent, basename(repository.root));
      yield* run(
        repository,
        allowed,
        ["worktree", "add", "--quiet", "-b", branch, "--", folder, start],
        WORKTREE_LIMITS,
      ).pipe(
        Effect.onError(() =>
          Effect.andThen(deleteUnusedBranch(repository, allowed, { branch, start }), removeIfEmpty(parent)),
        ),
      );
      return { folder: EntryId.make(folder), start };
    }),
    renameUnpublishedBranch: Effect.fnUntraced(function* (worktree, allowed, branch, names) {
      const checkedOut = yield* runWithoutFiles(worktree, allowed, [...CHECKED_OUT, localRef(branch)]);
      if (checkedOut.trim() !== "*") return Option.none();
      const upstream = yield* runWithoutFiles(worktree, allowed, [
        ...READ_SETTING,
        `branch.${branch}.remote`,
      ]);
      const published = upstream.trim() !== "" || (yield* hasRefs(worktree, allowed, [remoteCopies(branch)]));
      if (published) return Option.none();
      for (const name of names) {
        if (yield* hasRefs(worktree, allowed, [localRef(name), remoteCopies(name)])) continue;
        yield* runWithoutFiles(worktree, allowed, ["branch", "--move", "--", branch, name]);
        return Option.some(name);
      }
      return Option.none();
    }),
    hasUnsavedWork: Effect.fnUntraced(function* (worktree, allowed) {
      if ((yield* run(worktree, allowed, STATUS)) !== "") return true;
      return (yield* run(worktree, allowed, UNREACHABLE)) !== "";
    }),
    removeWorktree: Effect.fnUntraced(function* (repository, allowed, { folder, ...branch }, discard) {
      yield* run(
        repository,
        allowed,
        ["worktree", "remove", ...(discard ? ["--force"] : []), "--", folder],
        WORKTREE_LIMITS,
      );
      yield* deleteUnusedBranch(repository, allowed, branch);
      yield* removeIfEmpty(dirname(folder));
    }),
  };
});
