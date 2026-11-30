import { COMMIT_ID } from "./commit-id.ts";

const COMMITTED = /^(?:commit\b|(?:cherry-pick|revert|am):|rebase \(|merge .+: Merge made )/;
const SWITCHED = /^checkout: moving from (\S+) to (\S+)/;
const RENAMED = /^Branch: renamed refs\/heads\/(\S+) to refs\/heads\/(\S+)$/;
const REBASE_STARTED = /^rebase \(start\)/;
const REBASE_ENDED = /^rebase \((?:finish|abort)\): returning to refs\/heads\/(\S+)$/;
const FIRST_BRANCH =
  /\t(?:checkout: moving from |Branch: renamed refs\/heads\/|rebase \((?:finish|abort)\): returning to refs\/heads\/)(\S+)/;

export const parseCommittedBranches = (headLog: string, checkedOut: string | null) => {
  const oldestFirst = new Set<string>();
  let branch = FIRST_BRANCH.exec(headLog)?.[1] ?? checkedOut;
  let hasCommits = false;

  const creditCommits = (name: string | null) => {
    if (hasCommits && name !== null && !COMMIT_ID.test(name)) {
      oldestFirst.delete(name);
      oldestFirst.add(name);
    }
    hasCommits = false;
  };

  for (const entry of headLog.split("\n")) {
    const message = entry.slice(entry.indexOf("\t") + 1);
    const [, left, entered] = SWITCHED.exec(message) ?? [];
    const [, oldName, newName] = RENAMED.exec(message) ?? [];
    const rebased = REBASE_ENDED.exec(message)?.[1];
    if (left !== undefined && entered !== undefined) {
      creditCommits(left);
      branch = entered;
    } else if (oldName !== undefined && newName !== undefined) {
      if (oldestFirst.delete(oldName)) oldestFirst.add(newName);
      branch = newName;
    } else if (rebased !== undefined) {
      creditCommits(rebased);
      branch = rebased;
    } else if (REBASE_STARTED.test(message)) {
      creditCommits(branch);
    } else if (COMMITTED.test(message)) {
      hasCommits = true;
    }
  }
  creditCommits(checkedOut);
  return [...oldestFirst].reverse();
};
