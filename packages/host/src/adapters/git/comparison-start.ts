import { devNull } from "node:os";
import { baseName, type ComparisonBase } from "@starlight/contracts";
import type { ComparisonOrigin, MergedPullRequest, RepositoryFailed } from "@starlight/core";
import { Array as Arr, Effect } from "effect";
import type { RunGit } from "./run-git.ts";
import { LIST_REFS, parseRefs, TRUNK_REFS, trunksIn } from "./trunks.ts";

const MERGE_BASE = /^\^([0-9a-f]+)$/m;
const MAX_COMMITS = 10_000;

interface ComparisonStart {
  readonly base: ComparisonBase;
  readonly from: string;
}

interface SharedStart extends ComparisonStart {
  readonly ref: string | null;
}

const findShared = (git: RunGit, revision: string) =>
  Effect.map(
    git(["rev-parse", "--revs-only", `HEAD...${revision}`]),
    (revisions) => MERGE_BASE.exec(revisions)?.[1],
  );

const findInBranch = (git: RunGit, ref: string) =>
  Effect.map(findShared(git, ref), (from): SharedStart | undefined =>
    from === undefined ? undefined : { base: { _tag: "Branch", name: baseName(ref) }, ref, from },
  );

const findBase = Effect.fnUntraced(function* (
  git: RunGit,
  { base, start }: ComparisonOrigin,
): Effect.fn.Return<SharedStart | undefined, RepositoryFailed> {
  const recorded = base === null ? undefined : yield* findInBranch(git, base);
  if (recorded) return recorded;
  const from = yield* findShared(git, start);
  if (from === undefined) return undefined;
  const containing = yield* git([...LIST_REFS, `--contains=${start}`, ...TRUNK_REFS]);
  const [trunk] = trunksIn(parseRefs(containing));
  const inTrunk = trunk === undefined ? undefined : yield* findInBranch(git, trunk);
  return inTrunk ?? { base: { _tag: "Start" }, ref: null, from };
});

const findNewest = Effect.fnUntraced(function* (
  git: RunGit,
  base: SharedStart,
  targets: ReadonlyArray<string>,
) {
  const found = yield* Effect.forEach(targets, (ref) => findInBranch(git, ref));
  const starts = [...found.filter((each) => each !== undefined), base];
  if (starts.length === 1) return base;
  const newest = yield* git(["merge-base", "--independent", ...starts.map(({ from }) => from)]);
  const commits = new Set(newest.split("\n"));
  return starts.find(({ from }) => commits.has(from)) ?? base;
});

const skipMerged = Effect.fnUntraced(function* (
  git: RunGit,
  base: SharedStart,
  merged: ReadonlyArray<MergedPullRequest>,
): Effect.fn.Return<ComparisonStart, RepositoryFailed> {
  const head = (yield* git(["rev-parse", "--symbolic-full-name", "HEAD"])).trim();
  const landed = merged
    .map((each) => ({ ...each, targetRef: `refs/remotes/origin/${each.target}` }))
    .filter(
      ({ branch, target, targetRef }) =>
        head === `refs/heads/${branch}` || base.ref === targetRef || base.ref === `refs/heads/${target}`,
    );
  if (landed.length === 0) return base;

  const targets = Arr.dedupe(landed.map(({ targetRef }) => targetRef)).filter((ref) => ref !== base.ref);
  const newest = yield* findNewest(git, base, targets);
  const since = yield* git([
    "rev-list",
    "--topo-order",
    "--ancestry-path",
    `--max-count=${MAX_COMMITS}`,
    `${newest.from}..HEAD`,
  ]);
  const numbers = new Map(
    landed.flatMap(({ number, commits }) => commits.map((commit) => [commit, number] as const)),
  );
  for (const from of since.split("\n")) {
    const number = numbers.get(from);
    if (number !== undefined) return { base: { _tag: "PullRequest", number }, from };
  }
  return newest;
});

export const findStart = Effect.fnUntraced(function* (
  git: RunGit,
  origin: ComparisonOrigin | null,
): Effect.fn.Return<ComparisonStart, RepositoryFailed> {
  const base = origin === null ? undefined : yield* findBase(git, origin);
  if (origin !== null && base) {
    return origin.merged.length === 0 ? base : yield* skipMerged(git, base, origin.merged);
  }
  const head = yield* findShared(git, "HEAD");
  const from = head ?? (yield* git(["hash-object", "-t", "tree", devNull])).trim();
  return { base: { _tag: "Head" }, from };
});
