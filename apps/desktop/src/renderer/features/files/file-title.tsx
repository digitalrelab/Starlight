import type { Entry, EntryRef } from "@starlight/client";
import { cn, type FinalFocus, TitleButton, titleField } from "@starlight/ui";
import { notifyManager } from "@tanstack/react-query";
import { type Ref, useImperativeHandle, useState } from "react";
import { EntryIcon } from "./entry-icon.tsx";
import { EntryName } from "./entry-name.tsx";
import { itemKindOf } from "./kind-icon.tsx";
import { NameField, renameDraft } from "./name-field.tsx";

export interface FileTitleHandle {
  readonly rename: () => void;
}

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly entry: Entry;
  readonly token: string | null;
  readonly className?: string;
  readonly finalFocus: FinalFocus;
  readonly ref?: Ref<FileTitleHandle>;
}

export const FileTitle = ({ projectId, directory, entry, token, className, finalFocus, ref }: Props) => {
  const [editing, setEditing] = useState<Entry | null>(null);
  useImperativeHandle(ref, () => ({ rename: () => setEditing(entry) }), [entry]);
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
        <TitleButton title={`Rename ${entry.name}`} onClick={() => setEditing(entry)}>
          <EntryName entry={entry} />
        </TitleButton>
      )}
    </span>
  );
};
