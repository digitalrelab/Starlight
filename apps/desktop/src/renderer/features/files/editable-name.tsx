import type { Entry, EntryRef } from "@starlight/client";
import { cn } from "@starlight/ui";
import { useState } from "react";
import { EntryName } from "./entry-name.tsx";
import { type FinalFocus, NameField, renameDraft } from "./name-field.tsx";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly entry: Entry;
  readonly className?: string;
  readonly finalFocus?: FinalFocus;
}

export const EditableName = ({ projectId, directory, entry, className, finalFocus }: Props) => {
  const [initialName, setInitialName] = useState<string | null>(null);
  const box = cn("min-w-0 rounded-md px-1.5 py-0.5", className);
  return initialName !== null ? (
    <NameField
      projectId={projectId}
      directory={directory}
      draft={{ ...renameDraft(entry), name: initialName }}
      className={cn(box, "flex-initial bg-neutral field-sizing-content")}
      onEnd={() => setInitialName(null)}
      finalFocus={finalFocus}
    />
  ) : (
    <button
      type="button"
      title={`Rename ${entry.name}`}
      onClick={() => setInitialName(entry.name)}
      className={cn(box, "flex cursor-text focus-ring hover:bg-neutral-subtle-hovered")}
    >
      <EntryName name={entry.name} />
    </button>
  );
};
