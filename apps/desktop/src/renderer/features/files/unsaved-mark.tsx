import { type Entry, stableKey } from "@starlight/client";
import { useStore } from "@starlight/store";
import { useStarlight } from "#renderer/lib/context.ts";
import { UnsavedDot } from "./unsaved-dot.tsx";

export const UnsavedMark = ({ entry }: { readonly entry: Entry }) => {
  const { sessions } = useStarlight();
  const id = stableKey(entry);
  return useStore(sessions.unsaved, () => sessions.isStuck(id)) ? <UnsavedDot /> : null;
};
