import type { EntryMatch } from "@starlight/client";

interface Candidate extends Pick<EntryMatch, "folders"> {
  readonly entry: Pick<EntryMatch["entry"], "name">;
}

export const disambiguate = (candidates: ReadonlyArray<Candidate>) => {
  const depths = new Map(candidates.map((candidate) => [candidate, 1]));
  const depthOf = (candidate: Candidate) => depths.get(candidate) ?? 1;
  const trailOf = (candidate: Candidate) => candidate.folders.slice(-depthOf(candidate)).join(" / ");
  let ambiguous = true;
  while (ambiguous) {
    ambiguous = false;
    const alike = Map.groupBy(candidates, (candidate) => `${candidate.entry.name}\0${trailOf(candidate)}`);
    for (const group of alike.values()) {
      if (group.length < 2) continue;
      for (const candidate of group) {
        if (depthOf(candidate) >= candidate.folders.length) continue;
        depths.set(candidate, depthOf(candidate) + 1);
        ambiguous = true;
      }
    }
  }
  return trailOf;
};
