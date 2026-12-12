import { type Entry, type EntryRef, entryReference } from "@starlight/client";
import { cn, type FinalFocus, TitleButton, titleField, Tooltip } from "@starlight/ui";
import { notifyManager } from "@tanstack/react-query";
import { useState } from "react";
import { useInlineRename } from "#renderer/lib/inline-renames.ts";
import { EntryIcon } from "./entry-icon.tsx";
import { EntryName } from "./entry-name.tsx";
import { itemKindOf } from "./kind-icon.tsx";
import { NameField, renameDraft } from "./name-field.tsx";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly entry: Entry;
  readonly token: string | null;
  readonly className?: string;
  readonly finalFocus: FinalFocus;
}

export const FileTitle = ({ projectId, directory, entry, token, className, finalFocus }: Props) => {
  const [editing, setEditing] = useState<Entry | null>(null);
  const renameLabel = `Rename ${entry.name}`;
  useInlineRename(entryReference(entry.ref), () => setEditing(entry));
  return (
    <span className={cn("flex min-w-0 items-center gap-0.5", className)}>
      <EntryIcon kind={itemKindOf(entry)} token={token} />
      {editing ? (
        <NameField
          projectId={projectId}
          directory={directory}
          draft={{ ...renameDraft(editing), target: entry.ref }}
          className={titleField}
          onEnd={notifyManager.batchCalls(() => setEditing(null))}
          finalFocus={finalFocus}
        />
      ) : (
        <Tooltip label={renameLabel}>
          <TitleButton aria-label={renameLabel} onClick={() => setEditing(entry)}>
            <EntryName entry={entry} />
          </TitleButton>
        </Tooltip>
      )}
    </span>
  );
};
