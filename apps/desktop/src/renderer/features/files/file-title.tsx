import type { Entry, EntryRef } from "@starlight/client";
import { cn } from "@starlight/ui";
import { notifyManager } from "@tanstack/react-query";
import { useState } from "react";
import { EntryIcon } from "./entry-icon.tsx";
import { EntryName } from "./entry-name.tsx";
import { itemKindOf } from "./kind-icon.tsx";
import { type FinalFocus, NameField, renameDraft } from "./name-field.tsx";

const NAME_BOX = "min-w-0 rounded-md px-1.5 py-0.5";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly entry: Entry;
  readonly token: string | null;
  readonly className?: string;
  readonly finalFocus?: FinalFocus;
}

export const FileTitle = ({ projectId, directory, entry, token, className, finalFocus }: Props) => {
  const [editing, setEditing] = useState<Entry | null>(null);
  return (
    <span className={cn("flex min-w-0 items-center gap-0.5", className)}>
      <EntryIcon kind={itemKindOf(entry)} token={token} />
      {editing ? (
        <NameField
          projectId={projectId}
          directory={directory}
          draft={{ ...renameDraft(editing), target: entry.ref }}
          className={cn(NAME_BOX, "flex-initial bg-neutral field-sizing-content")}
          onEnd={notifyManager.batchCalls(() => setEditing(null))}
          finalFocus={finalFocus}
        />
      ) : (
        <button
          type="button"
          title={`Rename ${entry.name}`}
          onClick={() => setEditing(entry)}
          className={cn(NAME_BOX, "flex cursor-text focus-ring hover:bg-neutral-subtle-hovered")}
        >
          <EntryName name={entry.name} />
        </button>
      )}
    </span>
  );
};
