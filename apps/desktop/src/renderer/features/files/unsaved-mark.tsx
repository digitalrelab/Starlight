import { type Entry, isStuck, stableKey } from "@starlight/client";
import { useStore } from "@starlight/store";
import { useStarlight } from "#renderer/lib/context.ts";
import { UnsavedDot } from "./unsaved-dot.tsx";

export const UnsavedMark = ({ entry }: { readonly entry: Entry }) => {
  const { sessions } = useStarlight();
  const stuck = useStore(sessions.unsaved, (unsaved) => isStuck(unsaved.get(stableKey(entry))));
  return stuck ? <UnsavedDot /> : null;
};
