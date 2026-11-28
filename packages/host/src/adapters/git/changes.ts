import type { ChangeType } from "@starlight/contracts";

const TRACKED = /^1 (\S\S) (?:\S+ ){6}([^]+)$/;
const UNMERGED = /^u \S\S (?:\S+ ){8}([^]+)$/;
const UNTRACKED = /^\? ([^]+)$/;

const trackedType = (states: string): ChangeType =>
  states.includes("D") ? "deleted" : states.includes("A") ? "added" : "modified";

const parseRecord = (record: string): readonly [string, ChangeType] | undefined => {
  const [, states, tracked] = TRACKED.exec(record) ?? [];
  if (states !== undefined && tracked !== undefined) return [tracked, trackedType(states)];
  const unmerged = UNMERGED.exec(record)?.[1];
  if (unmerged !== undefined) return [unmerged, "conflicted"];
  const untracked = UNTRACKED.exec(record)?.[1];
  return untracked === undefined ? undefined : [untracked, "added"];
};

export const parseChanges = (output: string) => {
  const changes = new Map<string, ChangeType>();
  for (const record of output.split("\0")) {
    const [path, type] = parseRecord(record) ?? [];
    if (path !== undefined && type !== undefined) changes.set(path, changes.has(path) ? "modified" : type);
  }
  return [...changes].sort(([a], [b]) => (a < b ? -1 : 1));
};
