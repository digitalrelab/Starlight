import { lstat } from "node:fs/promises";
import { devNull } from "node:os";
import { join, relative } from "node:path";
import { type EntryId, sumLineTotals } from "@starlight/contracts";
import type { FoundComparison, LocatedRepository, RepositoryFailed } from "@starlight/core";
import { Effect } from "effect";
import type { OutputLimits } from "#adapters/command.ts";
import { inPath, PATCH } from "./arguments.ts";
import { GIT_LIMITS, MAX_FILE_BYTES } from "./limits.ts";
import { countNewFiles, readNewFile } from "./new-files.ts";
import { newFileDiff, parsePatch } from "./patch.ts";
import { parseSummary } from "./summary.ts";

const PATCH_LIMITS = { ...GIT_LIMITS, maxBuffer: 4 * MAX_FILE_BYTES };

const DIFF = [
  "-c",
  `core.bigFileThreshold=${MAX_FILE_BYTES}`,
  "-c",
  "diff.suppressBlankEmpty=false",
  "diff",
  ...PATCH,
  "--no-renames",
  "--no-relative",
];
const SUMMARY = [...DIFF, "--raw", "--numstat", "-z", "--no-abbrev"];
const HUNKS = [...DIFF, "--unified=3", "--inter-hunk-context=0"];
const MERGE_BASE = /^\^([0-9a-f]+)$/m;

export type RunGit = (
  args: ReadonlyArray<string>,
  limits?: OutputLimits,
) => Effect.Effect<string, RepositoryFailed>;

const findStart = Effect.fnUntraced(function* (git: RunGit, bases: ReadonlyArray<string>) {
  for (const base of [...bases, "HEAD"]) {
    const revisions = yield* git(["rev-parse", "--revs-only", `HEAD...${base}`]);
    const from = MERGE_BASE.exec(revisions)?.[1];
    if (from !== undefined) return { base, from };
  }
  const emptyTree = yield* git(["hash-object", "-t", "tree", devNull]);
  return { base: "HEAD", from: emptyTree.trim() };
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
  const newFiles = yield* countNewFiles(root, listedNew);

  const files = listed.map(({ path, modified }) => {
    const { origin, type, lineTotals } = tracked.get(path) ?? {
      origin: "",
      type: "added",
      lineTotals: newFiles.lineTotals.get(path) ?? null,
    };
    return { path, type, lineTotals, version: `${origin} ${modified}` };
  });

  const counted = [
    ...Array.from(tracked.values(), ({ lineTotals }) => lineTotals),
    ...newFiles.lineTotals.values(),
  ].filter((lineTotals) => lineTotals !== null);

  return {
    base,
    from,
    files,
    total: paths.length,
    lineTotals: sumLineTotals(counted),
    partial: newFiles.partial || listedNew.length < created.length,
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
