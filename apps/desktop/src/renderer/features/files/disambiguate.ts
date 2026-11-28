export interface Placed {
  readonly name: string;
  readonly folders: ReadonlyArray<string>;
}

export const disambiguate = <A>(items: ReadonlyArray<A>, placeOf: (item: A) => Placed) => {
  const depths = new Map(items.map((item) => [item, 1]));
  const depthOf = (item: A) => depths.get(item) ?? 1;
  const trailOf = (item: A) => placeOf(item).folders.slice(-depthOf(item)).join(" / ");
  let ambiguous = true;
  while (ambiguous) {
    ambiguous = false;
    const alike = Map.groupBy(items, (item) => `${placeOf(item).name}\0${trailOf(item)}`);
    for (const group of alike.values()) {
      if (group.length < 2) continue;
      for (const item of group) {
        if (depthOf(item) >= placeOf(item).folders.length) continue;
        depths.set(item, depthOf(item) + 1);
        ambiguous = true;
      }
    }
  }
  return trailOf;
};
