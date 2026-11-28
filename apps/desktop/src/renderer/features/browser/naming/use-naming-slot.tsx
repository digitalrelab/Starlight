import { type EntryRef, entryKey } from "@starlight/client";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { NameField } from "#renderer/features/files/name-field.tsx";
import { listOf } from "#renderer/features/browser/layouts/events.ts";
import type { NamingSlot } from "#renderer/features/browser/layouts/naming-slot.ts";
import { endNaming, useNaming } from "./session.ts";

interface Outcomes {
  readonly compose: (directory: EntryRef, file: EntryRef) => void;
  readonly land: (entry: EntryRef) => void;
}

export const useNamingSlot = (
  projectId: string,
  directory: EntryRef | null,
  { compose, land }: Outcomes,
): NamingSlot | null => {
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
        onNamed={(ref) =>
          naming.target === null && naming.kind === "file" ? compose(directory, ref) : land(ref)
        }
        onEnd={(field) => {
          if (field && field === document.activeElement) listOf(field)?.focus({ preventScroll: true });
          endNaming(naming);
        }}
      />
    ),
  };
};
