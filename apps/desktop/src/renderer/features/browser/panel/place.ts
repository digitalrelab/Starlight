import { type Crumb, type Entry, type EntryRef, entryKey } from "@starlight/client";
import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { directoryKey } from "#renderer/features/navigation/directory-search.ts";

export interface Place {
  readonly directory: EntryRef | null;
  readonly trail: ReadonlyArray<Crumb>;
}

export const childOf = (place: Place, entry: Entry): Place => ({
  directory: entry.ref,
  trail: [...place.trail, { ref: entry.ref, name: entry.name }],
});

export const parentOf = ({ trail }: Place): Place | undefined =>
  trail.length === 0 ? undefined : { directory: trail.at(-2)?.ref ?? null, trail: trail.slice(0, -1) };

export const stepToward = (from: Place, ancestor: Place): Crumb | undefined => {
  const within = ancestor.trail.every((crumb, depth) => {
    const step = from.trail[depth];
    return step !== undefined && entryKey(step.ref) === entryKey(crumb.ref);
  });
  return within ? from.trail[ancestor.trail.length] : undefined;
};

export const usePlace = (
  current: Place,
  navigate: (directory: EntryRef | null) => void,
  onExternalArrival: (arrival: Place, previous: Place) => void,
) => {
  const [pending, setPending] = useState<Place>();
  const issued = useRef(new Set<string>());
  const arrived = useRef(directoryKey(current.directory));
  const at = pending ?? current;
  const previous = useRef(at);
  const currentKey = directoryKey(current.directory);

  const arrive = useEffectEvent((key: string) => {
    if (arrived.current === key) return;
    arrived.current = key;
    const isExternal = !pending || directoryKey(pending.directory) !== key;
    if (isExternal && issued.current.has(key)) return;
    setPending(undefined);
    issued.current.clear();
    if (isExternal) onExternalArrival(current, previous.current);
  });
  useLayoutEffect(() => arrive(currentKey), [currentKey]);
  useLayoutEffect(() => {
    previous.current = at;
  });

  const go = (place: Place) => {
    const key = directoryKey(place.directory);
    if (key === directoryKey(at.directory)) return;
    issued.current.add(key);
    setPending(place);
    navigate(place.directory);
  };

  return { at, go };
};
