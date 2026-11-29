import { useStore } from "@starlight/store";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { startInCopy } from "#renderer/features/projects/start-in-copy.ts";

const NOT_READY = "Can’t make a separate copy right now. Choose Project files, or try again.";

export const useWorkplace = (projectId: string) => {
  const { queries, queryClient } = useStarlight();
  const query = queries.worktreeOptions(projectId);
  const { data: options } = useQuery(query);
  const startsSeparate = useStore(startInCopy(projectId)) === "yes";
  const [picked, setPicked] = useState<boolean | null>(null);
  const [pickedBase, setBase] = useState<string | null>(null);

  const baseIn = (ready: Extract<typeof options, { readonly _tag: "Ready" }>) =>
    ready.bases.find((base) => base === pickedBase) ?? ready.recommended;

  return {
    options,
    separate: picked ?? (startsSeparate && options?._tag !== "Unavailable"),
    base: options?._tag === "Ready" ? baseIn(options) : null,
    setSeparate: setPicked,
    setBase,
    resolveBase: async () => {
      if (!(picked ?? startsSeparate)) return null;
      const current = await queryClient.fetchQuery(query);
      if (current._tag === "Ready") return baseIn(current);
      if (current._tag === "Unavailable" && picked === null) return null;
      throw new Error(NOT_READY);
    },
  };
};

export type Workplace = ReturnType<typeof useWorkplace>;
