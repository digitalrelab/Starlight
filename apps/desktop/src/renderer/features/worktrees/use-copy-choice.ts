import type { WorktreeOptions } from "@starlight/client";
import { type Store, useStore } from "@starlight/store";
import { useQuery } from "@tanstack/react-query";
import { lastStartPlace, type StartPlace } from "#renderer/features/projects/start-place.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import type { StartPick } from "./start-pick.ts";

const NOT_READY = "Can’t make a separate copy right now. Choose Project files, or try again.";
const BASE_MISSING = "Choose another branch to start from, then try again.";

export const useCopyChoice = (projectId: string, picked: Store<StartPick | null>) => {
  const { queries, queryClient } = useStarlight();
  const query = queries.worktreeOptions(projectId);
  const { data: options } = useQuery(query);
  const lastPlace = lastStartPlace(projectId);
  const startPlace = useStore(lastPlace);
  const pick = useStore(picked);
  const preferred = pick?.place ?? startPlace;
  const placeFor = (current: WorktreeOptions | undefined) =>
    pick === null && current?._tag === "Unavailable" ? "project" : preferred;
  const choose = (next: StartPick) => {
    picked.set(next);
    lastPlace.set(next.place);
  };

  return {
    options,
    place: placeFor(options),
    base: pick?.base ?? (options?._tag === "Ready" ? options.recommended : null),
    setPlace: (place: StartPlace) => choose({ place, base: pick?.base ?? null }),
    setBase: (base: string) => choose({ place: "copy", base }),
    resolveBase: async () => {
      if (preferred === "project") return null;
      const current = await queryClient.fetchQuery({ ...query, staleTime: 0 });
      if (placeFor(current) === "project") return null;
      if (current._tag !== "Ready") throw new Error(NOT_READY);
      const base = pick?.base ?? current.recommended;
      if (!current.bases.includes(base)) throw new Error(BASE_MISSING);
      return base;
    },
  };
};

export type CopyChoice = ReturnType<typeof useCopyChoice>;
