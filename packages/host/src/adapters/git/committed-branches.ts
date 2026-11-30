import { COMMIT_ID } from "./commit-id.ts";

const COMMITTED =
  /^(?:commit\b|(?:cherry-pick|revert|am):|rebase \((?!start|finish|abort)|merge .+: Merge made )/;
const SWITCHED = /^checkout: moving from (\S+) to /;
const RENAMED = /^Branch: renamed refs\/heads\/(\S+) to refs\/heads\/(\S+)$/;

export const parseCommittedBranches = (headLog: string, checkedOut: string | null) => {
  const currentNames = new Map<string, string>();
  const currentName = (name: string) => currentNames.get(name) ?? name;
  const committed = new Set<string>();
  let branch = checkedOut;
  for (const entry of headLog.split("\n").reverse()) {
    const message = entry.slice(entry.indexOf("\t") + 1);
    const left = SWITCHED.exec(message)?.[1];
    const [, oldName, newName] = RENAMED.exec(message) ?? [];
    if (left !== undefined) branch = COMMIT_ID.test(left) ? null : currentName(left);
    else if (oldName !== undefined && newName !== undefined) currentNames.set(oldName, currentName(newName));
    else if (branch !== null && COMMITTED.test(message)) committed.add(branch);
  }
  return [...committed];
};
