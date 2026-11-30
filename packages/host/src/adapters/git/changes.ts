import type { ChangeType, RepositoryChange } from "@starlight/contracts";

const TRACKED = /^1 (\S\S) ([NS])\S{3} (?:\S+ ){5}([^]+)$/;
const UNMERGED = /^u \S\S (?:\S+ ){8}([^]+)$/;
const UNTRACKED = /^\? ([^]+?)(\/?)$/;
const SUBMODULE = "S";

const addedType = (isFolder: boolean): ChangeType => (isFolder ? "addedFolder" : "added");

const trackedType = (states: string, isSubmodule: boolean): ChangeType => {
  if (states.includes("D")) return "deleted";
  return states.includes("A") ? addedType(isSubmodule) : "modified";
};

const parseRecord = (record: string): RepositoryChange | undefined => {
  const [, states, module, tracked] = TRACKED.exec(record) ?? [];
  if (states !== undefined && tracked !== undefined) {
    return { path: tracked, type: trackedType(states, module === SUBMODULE) };
  }
  const unmerged = UNMERGED.exec(record)?.[1];
  if (unmerged !== undefined) return { path: unmerged, type: "conflicted" };
  const [, untracked, slash] = UNTRACKED.exec(record) ?? [];
  return untracked === undefined ? undefined : { path: untracked, type: addedType(slash === "/") };
};

export const parseChanges = (output: string) => {
  const changes = new Map<string, RepositoryChange>();
  for (const record of output.split("\0")) {
    const change = parseRecord(record);
    if (change) changes.set(change.path, changes.has(change.path) ? { ...change, type: "modified" } : change);
  }
  return [...changes.values()].sort((a, b) => (a.path < b.path ? -1 : 1));
};
