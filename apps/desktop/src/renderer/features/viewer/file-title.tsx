import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import { cn } from "@starlight/ui";
import { useState } from "react";
import { useDirectoryMedia } from "#renderer/features/files/directory-media.ts";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { EntryName } from "#renderer/features/files/entry-name.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { NameField } from "#renderer/features/files/name-field.tsx";

const NAME = "app-no-drag min-w-0 rounded-md px-1.5 py-0.5";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly entry: Entry;
  readonly onRenamed: (ref: EntryRef) => void;
}

export const FileTitle = ({ projectId, directory, entry, onRenamed }: Props) => {
  const media = useDirectoryMedia(projectId, directory)?.get(entryKey(entry.ref));
  const [renaming, setRenaming] = useState(false);
  return (
    <>
      <EntryIcon kind={itemKindOf(entry)} token={media?.token ?? null} />
      {renaming ? (
        <NameField
          projectId={projectId}
          directory={directory}
          draft={{ target: entry.ref, kind: entry.kind, name: entry.name, problem: null }}
          className={cn(NAME, "flex-initial bg-neutral field-sizing-content")}
          onNamed={onRenamed}
          onEnd={() => setRenaming(false)}
        />
      ) : (
        <button
          type="button"
          title={`Rename ${entry.name}`}
          onClick={() => setRenaming(true)}
          className={cn(NAME, "flex cursor-text focus-ring hover:bg-neutral-subtle-hovered")}
        >
          <EntryName name={entry.name} />
        </button>
      )}
    </>
  );
};
