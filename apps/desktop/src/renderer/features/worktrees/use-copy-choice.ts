import { type Store, useStore } from "@starlight/store";
import { useQuery } from "@tanstack/react-query";
import { useStartPlace } from "#renderer/features/projects/start-place.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import type { CopyPick } from "./copy-pick.ts";

const NOT_READY = "Can’t make a separate copy right now. Choose Project files, or try again.";
const BASE_MISSING = "Choose another branch to start from, then try again.";

export const useCopyChoice = (projectId: string, picked: Store<CopyPick | null>) => {
  const { queries, queryClient } = useStarlight();
  const query = queries.worktreeOptions(projectId);
  const { data: options } = useQuery(query);
  const startPlace = useStartPlace(projectId);
  const pick = useStore(picked);
  const place = pick?.place ?? startPlace;
  const base = pick?.base ?? (options?._tag === "Ready" ? options.recommended : null);

  return {
    options,
    place: pick === null && options?._tag === "Unavailable" ? "project" : place,
    base,
    setPlace: (next: CopyPick["place"]) => picked.set({ place: next, base: pick?.base ?? null }),
    setBase: (next: string) => picked.set({ place: "copy", base: next }),
    resolveBase: async () => {
      if (place === "project") return null;
      const current = await queryClient.fetchQuery(query);
      if (current._tag === "Ready") {
        const start = pick?.base ?? current.recommended;
        if (!current.bases.includes(start)) throw new Error(BASE_MISSING);
        return start;
      }
      if (current._tag === "Unavailable" && pick === null) return null;
      throw new Error(NOT_READY);
    },
  };
};

export type CopyChoice = ReturnType<typeof useCopyChoice>;
