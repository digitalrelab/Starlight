import { type EntryRef, entryKey } from "@starlight/client";
import { useNavigate } from "@tanstack/react-router";
import { composeLink } from "#renderer/features/browser/directory-search.ts";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { NameField } from "#renderer/features/files/name-field.tsx";
import { listOf } from "#renderer/features/browser/layouts/events.ts";
import type { NamingSlot } from "#renderer/features/browser/layouts/naming-slot.ts";
import { endNaming, useNaming } from "./session.ts";

export const useNamingSlot = (
  projectId: string,
  directory: EntryRef | null,
  onLand: (entry: EntryRef) => void,
): NamingSlot | null => {
  const navigate = useNavigate();
  const naming = useNaming(directory);
  if (!naming || !directory) return null;
  return {
    entry: naming.target && entryKey(naming.target),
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
        onEnd={(field) => {
          if (field && field === document.activeElement) listOf(field)?.focus({ preventScroll: true });
          endNaming(naming);
        }}
      />
    ),
  };
};
