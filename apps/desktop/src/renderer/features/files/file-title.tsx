import type { Entry, EntryRef } from "@starlight/client";
import { cn } from "@starlight/ui";
import { useState } from "react";
import { useEntryMedia } from "./directory-media.ts";
import { EntryIcon } from "./entry-icon.tsx";
import { EntryName } from "./entry-name.tsx";
import { itemKindOf } from "./kind-icon.tsx";
import { type FinalFocus, NameField, renameDraft } from "./name-field.tsx";

const NAME = "min-w-0 rounded-md px-1.5 py-0.5";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly entry: Entry;
  readonly className?: string;
  readonly finalFocus?: FinalFocus;
}

export const FileTitle = ({ projectId, directory, entry, className, finalFocus }: Props) => {
  const media = useEntryMedia(projectId, directory, entry.ref);
  const [initialName, setInitialName] = useState<string | null>(null);
  return (
    <span className={cn("flex min-w-0 items-center gap-0.5 font-medium", className)}>
      <EntryIcon kind={itemKindOf(entry)} token={media?.token ?? null} />
      {initialName !== null ? (
        <NameField
          projectId={projectId}
          directory={directory}
          draft={{ ...renameDraft(entry), name: initialName }}
          className={cn(NAME, "flex-initial bg-neutral field-sizing-content")}
          onEnd={() => setInitialName(null)}
          finalFocus={finalFocus}
        />
      ) : (
        <button
          type="button"
          title={`Rename ${entry.name}`}
          onClick={() => setInitialName(entry.name)}
          className={cn(NAME, "flex cursor-text focus-ring hover:bg-neutral-subtle-hovered")}
        >
          <EntryName name={entry.name} />
        </button>
      )}
    </span>
  );
};
