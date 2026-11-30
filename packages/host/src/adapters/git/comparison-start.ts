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

const findTrunk = (git: RunGit, ...filters: ReadonlyArray<string>) =>
  Effect.map(git([...LIST_REFS, ...filters, ...TRUNK_REFS]), (refs) => trunksIn(parseRefs(refs))[0]);

const targetRef = ({ target }: MergedPullRequest) => originRef(target);

const isInto = (ref: string | null | undefined, merged: MergedPullRequest) =>
  ref === targetRef(merged) || ref === localRef(merged.target);

const findBase = Effect.fnUntraced(function* (
  git: RunGit,
  { base, start }: CopyHistory,
): Effect.fn.Return<SharedStart | undefined, RepositoryFailed> {
  const recorded = base === null ? undefined : yield* findInBranch(git, base);
  if (recorded) return recorded;
  const from = yield* findShared(git, start);
  if (from === undefined) return undefined;
  const trunk = yield* findTrunk(git, `--contains=${start}`);
  const inTrunk = trunk === undefined ? undefined : yield* findInBranch(git, trunk);
  return inTrunk ?? { base: { _tag: "Start" }, ref: null, from };
});

const findLastMerged = (
  git: RunGit,
  { from }: ComparisonStart,
  mergedStarts: ReadonlyMap<string, ComparisonStart>,
) =>
  Effect.map(git(["rev-list", "--topo-order", "--ancestry-path", `${from}..HEAD`]), (since) =>
    since
      .split("\n")
      .map((commit) => mergedStarts.get(commit))
      .find((start) => start !== undefined),
  );

const skipMerged = Effect.fnUntraced(function* (
  git: RunGit,
  base: SharedStart,
  merged: ReadonlyArray<MergedPullRequest>,
): Effect.fn.Return<ComparisonStart, RepositoryFailed> {
  if (merged.length === 0) return base;
  const [head, trunk] = yield* Effect.all(
    [git(["rev-parse", "--symbolic-full-name", "HEAD"]), findTrunk(git)],
    { concurrency: "unbounded" },
  );
  const isDirect = (each: MergedPullRequest) =>
    head.trim() === localRef(each.branch) || isInto(base.ref, each);
  const landed = merged.filter((each) => isDirect(each) || isInto(trunk, each));
  if (landed.length === 0) return base;

  const mergedStarts = new Map(
    landed.flatMap(({ number, commits }) =>
      commits.map((from): [string, ComparisonStart] => [
        from,
        { base: { _tag: "PullRequest", number }, from },
      ]),
    ),
  );
  const sinceBase = yield* findLastMerged(git, base, mergedStarts);
  const targets = Arr.dedupe(landed.map(targetRef)).filter((ref) => ref !== base.ref);
  const inTargets = (yield* Effect.forEach(targets, (ref) => findInBranch(git, ref), {
    concurrency: "unbounded",
  })).filter((each) => each !== undefined);
  if (inTargets.length === 0) return sinceBase ?? base;

  const preferred = new Set<string | null>(
    landed
      .filter((each) => isDirect(each) || (sinceBase && each.commits.includes(sinceBase.from)))
      .map(targetRef),
  );
  const starts = [
    ...inTargets.filter(({ ref }) => preferred.has(ref)),
    base,
    ...inTargets.filter(({ ref }) => !preferred.has(ref)),
  ];
  const independent = yield* git(["merge-base", "--independent", ...starts.map(({ from }) => from)]);
  const newest = starts.find(({ from }) => independent.includes(from)) ?? base;
  const last = newest === base ? sinceBase : yield* findLastMerged(git, newest, mergedStarts);
  return last ?? newest;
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
