import type { ChangeType, RepositoryChange } from "@starlight/contracts";

const TRACKED = /^1 (\S\S) (?:\S+ ){6}([^]+)$/;
const UNMERGED = /^u \S\S (?:\S+ ){8}([^]+)$/;
const UNTRACKED = /^\? ([^]+)$/;

const trackedType = (states: string): ChangeType =>
  states.includes("D") ? "deleted" : states.includes("A") ? "added" : "modified";

const parseRecord = (record: string): RepositoryChange | undefined => {
  const [, states, tracked] = TRACKED.exec(record) ?? [];
  if (states !== undefined && tracked !== undefined) {
    return { path: tracked, type: trackedType(states), isFolder: false };
  }
  const unmerged = UNMERGED.exec(record)?.[1];
  if (unmerged !== undefined) return { path: unmerged, type: "conflicted", isFolder: false };
  const untracked = UNTRACKED.exec(record)?.[1];
  if (untracked === undefined) return undefined;
  const isFolder = untracked.endsWith("/");
  return { path: isFolder ? untracked.slice(0, -1) : untracked, type: "added", isFolder };
};

export const parseChanges = (output: string) => {
  const changes = new Map<string, RepositoryChange>();
  for (const record of output.split("\0")) {
    const change = parseRecord(record);
    if (change) changes.set(change.path, changes.has(change.path) ? { ...change, type: "modified" } : change);
  }
  return [...changes.values()].sort((a, b) => (a.path < b.path ? -1 : 1));
};
