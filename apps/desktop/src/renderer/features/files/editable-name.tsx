import type { Entry, EntryRef } from "@starlight/client";
import { cn } from "@starlight/ui";
import { useState } from "react";
import { EntryName } from "./entry-name.tsx";
import { type NameDraft, NameField, renameDraft } from "./name-field.tsx";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly entry: Entry;
  readonly className?: string;
  readonly onEnd?: (field: HTMLInputElement | null) => void;
}

export const EditableName = ({ projectId, directory, entry, className, onEnd }: Props) => {
  const [draft, setDraft] = useState<NameDraft | null>(null);
  const box = cn("min-w-0 rounded-md px-1.5 py-0.5", className);
  return draft ? (
    <NameField
      projectId={projectId}
      directory={directory}
      draft={draft}
      className={cn(box, "flex-initial bg-neutral field-sizing-content")}
      onEnd={(field) => {
        onEnd?.(field);
        setDraft(null);
      }}
    />
  ) : (
    <button
      type="button"
      title={`Rename ${entry.name}`}
      onClick={() => setDraft(renameDraft(entry))}
      className={cn(box, "flex cursor-text focus-ring hover:bg-neutral-subtle-hovered")}
    >
      <EntryName name={entry.name} />
    </button>
  );
};
