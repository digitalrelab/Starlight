import { type Entry, type EntryRef, entryKey } from "@starlight/client";
import { useDirectoryMedia } from "#renderer/features/files/directory-media.ts";
import { EditableName } from "#renderer/features/files/editable-name.tsx";
import { EntryIcon } from "#renderer/features/files/entry-icon.tsx";
import { itemKindOf } from "#renderer/features/files/kind-icon.tsx";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly entry: Entry;
}

export const FileTitle = ({ projectId, directory, entry }: Props) => {
  const media = useDirectoryMedia(projectId, directory)?.get(entryKey(entry.ref));
  return (
    <>
      <EntryIcon kind={itemKindOf(entry)} token={media?.token ?? null} />
      <EditableName projectId={projectId} directory={directory} entry={entry} className="app-no-drag" />
    </>
  );
};
