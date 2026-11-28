import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import { useIsMutating } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { composeLink } from "#renderer/features/browser/directory-search.ts";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { NameField } from "#renderer/features/files/name-field.tsx";
import { listOf } from "#renderer/features/browser/layouts/events.ts";
import type { NamingSlot } from "#renderer/features/browser/layouts/naming-slot.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { endNaming, isNaming, useNaming } from "./session.ts";

export const useNamingSlot = (
  projectId: string,
  directory: EntryRef | null,
  entries: ReadonlyArray<Entry> | undefined,
  onLand: (entry: EntryRef) => void,
): NamingSlot | null => {
  const navigate = useNavigate();
  const { mutations } = useStarlight();
  const naming = useNaming(directory);
  const saving = useIsMutating({ mutationKey: mutations.nameEntry().mutationKey }) > 0;
  const target = naming?.target ? entryKey(naming.target) : null;
  const isGone = target !== null && entries?.every(({ ref }) => entryKey(ref) !== target);
  useEffect(() => {
    if (naming && isGone && !saving) endNaming(naming);
  }, [naming, isGone, saving]);
  if (!naming || !directory) return null;
  return {
    entry: target,
    kind: itemKindOf(naming),
    field: (
      <NameField
        key={naming.key}
        projectId={projectId}
        directory={directory}
        draft={naming}
        onNamed={(ref) => {
          if (naming.target === null && naming.kind === "file")
            void navigate(composeLink(projectId, directory, ref));
          else onLand(ref);
        }}
        onEnd={() => endNaming(naming)}
        isCurrent={() => isNaming(naming)}
        finalFocus={listOf}
      />
    ),
  };
};
