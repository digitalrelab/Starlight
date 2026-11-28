import type { EntryMatch } from "@starlight/client";

interface Place extends Pick<EntryMatch, "folders"> {
  readonly entry: Pick<EntryMatch["entry"], "name">;
}

export const disambiguate = (places: ReadonlyArray<Place>) => {
  const depths = new Map(places.map((place) => [place, 1]));
  const depthOf = (place: Place) => depths.get(place) ?? 1;
  const trailOf = (place: Place) => place.folders.slice(-depthOf(place)).join(" / ");
  let ambiguous = true;
  while (ambiguous) {
    ambiguous = false;
    const alike = Map.groupBy(places, (place) => `${place.entry.name}\0${trailOf(place)}`);
    for (const group of alike.values()) {
      if (group.length < 2) continue;
      for (const place of group) {
        if (depthOf(place) >= place.folders.length) continue;
        depths.set(place, depthOf(place) + 1);
        ambiguous = true;
      }
    }
  }
  return trailOf;
};
