import { lstat } from "node:fs/promises";
import { devNull } from "node:os";
import { join, relative } from "node:path";
import type { EntryId } from "@starlight/contracts";
import type { FoundComparison, LocatedRepository, RepositoryFailed } from "@starlight/core";
import { Effect, Option } from "effect";
import type { OutputLimits } from "#adapters/command.ts";
import { inPath, PATCH } from "./arguments.ts";
import { FILE_LIMIT } from "./limits.ts";
import { countNewFiles, readNewFile } from "./new-files.ts";
import { newFileDiff, parsePatch } from "./patch.ts";
import { parseSummary } from "./summary.ts";

const PATCH_LIMITS = { timeout: 30_000, maxBuffer: 4 * FILE_LIMIT };

const DIFF = [
  "-c",
  `core.bigFileThreshold=${FILE_LIMIT}`,
  "-c",
  "diff.suppressBlankEmpty=false",
  "diff",
  ...PATCH,
  "--no-renames",
  "--no-relative",
];
const SUMMARY = [...DIFF, "--raw", "--numstat", "-z", "--no-abbrev"];
const HUNKS = [...DIFF, "--unified=3", "--inter-hunk-context=0"];

export type RunGit = (
  args: ReadonlyArray<string>,
  limits?: OutputLimits,
) => Effect.Effect<string, RepositoryFailed>;

const findStart = Effect.fnUntraced(function* (git: RunGit, bases: ReadonlyArray<string>) {
  for (const base of bases) {
    const found = yield* Effect.option(git(["merge-base", "HEAD", base]));
    if (Option.isSome(found)) return { base, from: found.value.trim() };
  }
  const head = yield* Effect.option(git(["rev-parse", "--verify", "--quiet", "HEAD^{commit}"]));
  const from = Option.isSome(head) ? head.value : yield* git(["hash-object", "-t", "tree", devNull]);
  return { base: null, from: from.trim() };
});

const findUntracked = (git: RunGit, repository: LocatedRepository, path: EntryId) =>
  Effect.map(
    git([
      "-C",
      repository.root,
      "ls-files",
      "--others",
      "--exclude-standard",
      "-z",
      ...inPath(repository, path),
    ]),
    (output) => output.split("\0").filter((found) => found !== "" && !found.endsWith("/")),
  );

const statIn = (root: string, path: string) =>
  lstat(join(root, path), { bigint: true }).then(
    ({ mtimeNs, size }) => ({ path, modified: `${mtimeNs}:${size}`, size: Number(size) }),
    () => ({ path, modified: "", size: 0 }),
  );

export const compare = Effect.fnUntraced(function* (
  git: RunGit,
  repository: LocatedRepository,
  scope: EntryId,
  bases: ReadonlyArray<string>,
  limit: number,
): Effect.fn.Return<FoundComparison, RepositoryFailed> {
  const { root } = repository;
  const { base, from } = yield* findStart(git, bases);
  const [summary, untracked] = yield* Effect.all(
    [git([...SUMMARY, from, ...inPath(repository, scope)]), findUntracked(git, repository, scope)],
    { concurrency: "unbounded" },
  );
  const tracked = parseSummary(summary);
  const created = untracked.filter((path) => !tracked.has(path));
  const paths = [...tracked.keys(), ...created].sort((a, b) => (a < b ? -1 : 1));
  const listed = yield* Effect.promise(() =>
    Promise.all(paths.slice(0, limit).map((path) => statIn(root, path))),
  );
  const listedNew = listed.filter(({ path }) => !tracked.has(path));
  const { counts, partial } = yield* countNewFiles(
    listedNew.map(({ path, size }) => ({ path: join(root, path), size })),
  );

  const files = listed.map(({ path, modified }) => {
    const file = tracked.get(path);
    const version = `${file?.origin ?? ""} ${modified}`;
    if (file) return { path, type: file.type, lines: file.lines, version };
    const added = counts.get(join(root, path)) ?? null;
    return {
      path,
      type: "added" as const,
      lines: added === null ? null : { added, removed: 0 },
      version,
    };
  });

  const lines = { added: 0, removed: 0 };
  for (const { added, removed } of [...tracked.values()].flatMap((file) => file.lines ?? [])) {
    lines.added += added;
    lines.removed += removed;
  }
  for (const added of counts.values()) lines.added += added ?? 0;

  return {
    base,
    from,
    files,
    total: paths.length,
    lines,
    partial: partial || listedNew.length < created.length,
  };
});

export const compareFile = Effect.fnUntraced(function* (
  git: RunGit,
  repository: LocatedRepository,
  file: EntryId,
  from: string,
) {
  const patch = yield* git([...HUNKS, from, "--", file], PATCH_LIMITS);
  if (patch !== "") return parsePatch(patch);
  const untracked = yield* findUntracked(git, repository, file);
  if (!untracked.includes(relative(repository.root, file))) return [];
  const content = yield* readNewFile(file);
  return content && newFileDiff(content);
});
