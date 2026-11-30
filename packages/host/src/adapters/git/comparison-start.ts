import { devNull } from "node:os";
import { baseName, type ComparisonBase } from "@starlight/contracts";
import type { CopyHistory, MergedPullRequest, RepositoryFailed } from "@starlight/core";
import { Array as Arr, Effect } from "effect";
import { LIST_REFS, localRef, originRef, parseRefs, TRUNK_REFS, trunksIn } from "./refs.ts";
import type { RunGit } from "./run-git.ts";

const MERGE_BASE = /^\^([0-9a-f]+)$/m;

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
  { base, start }: CopyHistory,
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
  if (merged.length === 0) return base;
  const head = (yield* git(["rev-parse", "--symbolic-full-name", "HEAD"])).trim();
  const landed = merged.filter(
    ({ branch, target }) =>
      head === localRef(branch) || base.ref === originRef(target) || base.ref === localRef(target),
  );
  if (landed.length === 0) return base;

  const targets = Arr.dedupe(landed.map(({ target }) => originRef(target))).filter((ref) => ref !== base.ref);
  const newest = yield* findNewest(git, base, targets);
  const since = yield* git(["rev-list", "--topo-order", "--ancestry-path", `${newest.from}..HEAD`]);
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
  history: CopyHistory | null,
): Effect.fn.Return<ComparisonStart, RepositoryFailed> {
  const base = history && (yield* findBase(git, history));
  if (history && base) return yield* skipMerged(git, base, history.merged);
  const head = yield* findShared(git, "HEAD");
  const from = head ?? (yield* git(["hash-object", "-t", "tree", devNull])).trim();
  return { base: { _tag: "Head" }, from };
});
