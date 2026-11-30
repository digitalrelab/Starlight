import { COMMIT_ID } from "./commit-id.ts";

const COMMITTED = /^(?:commit\b|(?:cherry-pick|revert|am):|(?:pull|merge)\b.*: Merge made )/;
const SWITCHED = /^checkout: moving from (\S+) to (\S+)/;
const RENAMED = /^Branch: renamed refs\/heads\/(\S+) to refs\/heads\/(\S+)$/;
const REBASE_STEP = /^(?:pull|rebase)\b[^()]* \((\w+)\): (?:returning to refs\/heads\/(\S+)$)?/;

export const parseCommittedBranches = (headLog: string, checkedOut: string | null) => {
  const oldestFirst = new Set<string>();
  let branch: string | undefined;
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
    const [, rebaseStep, rebased] = REBASE_STEP.exec(message) ?? [];
    const [, left = rebased, entered = rebased] = SWITCHED.exec(message) ?? [];
    const [, oldName, newName] = RENAMED.exec(message) ?? [];
    if (left !== undefined && entered !== undefined) {
      creditCommits(left);
      branch = entered;
    } else if (oldName !== undefined && newName !== undefined) {
      if (oldestFirst.delete(oldName)) oldestFirst.add(newName);
      branch = newName;
    } else if (rebaseStep === "start") {
      if (branch !== undefined) creditCommits(branch);
    } else if (rebaseStep !== undefined || COMMITTED.test(message)) {
      hasCommits = true;
    }
  }
  creditCommits(checkedOut);
  return [...oldestFirst].reverse();
};
