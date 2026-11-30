import { devNull } from "node:os";
import { baseName, type ComparisonBase, isOpenPullRequest } from "@starlight/contracts";
import type { CopyHistory, CopyPullRequest, RepositoryFailed } from "@starlight/core";
import { Array as Arr, Effect } from "effect";
import { GIT_LIMITS } from "./limits.ts";
import { LIST_REFS, localRef, originRef, parseRefs, TRUNK_REFS, trunksIn } from "./refs.ts";
import type { RunGit } from "./run-git.ts";

const WITHOUT_FETCHING = { ...GIT_LIMITS, env: { GIT_NO_LAZY_FETCH: "1" } };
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
    git(["rev-parse", "--revs-only", `HEAD...${revision}`], WITHOUT_FETCHING),
    (revisions) => MERGE_BASE.exec(revisions)?.[1],
  );

const findInBranch = (git: RunGit, ref: string, revision = ref) =>
  Effect.map(findShared(git, revision), (from): SharedStart | undefined =>
    from === undefined ? undefined : { base: { _tag: "Branch", name: baseName(ref) }, ref, from },
  );

const findTrunk = (git: RunGit, ...filters: ReadonlyArray<string>) =>
  Effect.map(git([...LIST_REFS, ...filters, ...TRUNK_REFS]), (refs) => trunksIn(parseRefs(refs))[0]);

const targetRef = ({ target }: CopyPullRequest) => originRef(target);

const isInto = (ref: string | null | undefined, pullRequest: CopyPullRequest) =>
  ref === targetRef(pullRequest) || ref === localRef(pullRequest.target);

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

const findNewest = (git: RunGit, starts: ReadonlyArray<SharedStart>) => {
  const commits = Arr.dedupe(starts.map(({ from }) => from));
  return commits.length < 2
    ? Effect.succeed(starts[0])
    : Effect.map(git(["merge-base", "--independent", ...commits]), (independent) =>
        starts.find(({ from }) => independent.includes(from)),
      );
};

const startsAfter = (merged: ReadonlyArray<CopyPullRequest>) =>
  new Map(
    merged.flatMap(({ number, commits }) =>
      commits.map((from): [string, ComparisonStart] => [
        from,
        { base: { _tag: "PullRequest", number }, from },
      ]),
    ),
  );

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

const findInTarget = Effect.fnUntraced(function* (
  git: RunGit,
  open: CopyPullRequest,
  merged: ReadonlyArray<CopyPullRequest>,
) {
  const ref = targetRef(open);
  const found = yield* Effect.forEach(
    open.mergeBase === null ? [ref] : [ref, open.mergeBase],
    (revision) => findInBranch(git, ref, revision),
    { concurrency: "unbounded" },
  );
  const inTarget = yield* findNewest(
    git,
    found.filter((each) => each !== undefined),
  );
  if (!inTarget) return undefined;
  const landed = merged.filter(({ target }) => target === open.target);
  if (landed.length === 0) return inTarget;
  return (yield* findLastMerged(git, inTarget, startsAfter(landed))) ?? inTarget;
});

const skipMerged = Effect.fnUntraced(function* (
  git: RunGit,
  head: string,
  base: SharedStart,
  merged: ReadonlyArray<CopyPullRequest>,
): Effect.fn.Return<ComparisonStart, RepositoryFailed> {
  const trunk = yield* findTrunk(git);
  const isDirect = (each: CopyPullRequest) => head === localRef(each.branch) || isInto(base.ref, each);
  const landed = merged.filter((each) => isDirect(each) || isInto(trunk, each));
  if (landed.length === 0) return base;

  const mergedStarts = startsAfter(landed);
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
  const newest = (yield* findNewest(git, starts)) ?? base;
  const last = newest === base ? sinceBase : yield* findLastMerged(git, newest, mergedStarts);
  return last ?? newest;
});

const findInCopy = Effect.fnUntraced(function* (
  git: RunGit,
  history: CopyHistory,
): Effect.fn.Return<ComparisonStart | undefined, RepositoryFailed> {
  const { pullRequests: newestFirst } = history;
  if (newestFirst.length === 0) return yield* findBase(git, history);
  const head = (yield* git(["rev-parse", "--revs-only", "--symbolic-full-name", "HEAD"])).trim();
  const open = newestFirst.find((each) => isOpenPullRequest(each) && head === localRef(each.branch));
  const merged = newestFirst.filter(({ state }) => state === "merged");
  const inTarget = open && (yield* findInTarget(git, open, merged));
  if (inTarget) return inTarget;
  const base = yield* findBase(git, history);
  return base && merged.length > 0 ? yield* skipMerged(git, head, base, merged) : base;
});

export const findStart = Effect.fnUntraced(function* (
  git: RunGit,
  history: CopyHistory | null,
): Effect.fn.Return<ComparisonStart, RepositoryFailed> {
  const inCopy = history && (yield* findInCopy(git, history));
  if (inCopy) return inCopy;
  const head = yield* findShared(git, "HEAD");
  const from = head ?? (yield* git(["hash-object", "-t", "tree", devNull])).trim();
  return { base: { _tag: "Head" }, from };
});
