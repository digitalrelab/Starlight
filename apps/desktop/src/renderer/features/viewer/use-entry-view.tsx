import { type Crumb, type Entry, entryKey, entryReference, stableKey } from "@starlight/client";
import { theaterOf } from "@starlight/ui";
import { useRef } from "react";
import { FavoriteButton } from "#renderer/features/favorites/favorite-controls.tsx";
import { FileTitle, type FileTitleHandle } from "#renderer/features/files/file-title.tsx";
import { Inspector } from "#renderer/features/inspector/inspector.tsx";
import { EntryMenu } from "./entry-menu.tsx";
import { FileStage } from "./file-stage.tsx";

interface ViewedEntry {
  readonly projectId: string;
  readonly trail: ReadonlyArray<Crumb>;
  readonly entry: Entry;
  readonly token: string | null;
  readonly composing?: boolean;
}

export const useEntryView = (viewed: ViewedEntry | null) => {
  const title = useRef<FileTitleHandle>(null);
  const folder = viewed?.trail.at(-1);
  if (!viewed || !folder) return null;
  const { projectId, trail, entry, token, composing = false } = viewed;
  const key = entryKey(entry.ref);
  return {
    title: (
      <FileTitle
        key={key}
        ref={title}
        projectId={projectId}
        directory={folder.ref}
        entry={entry}
        token={token}
        finalFocus={theaterOf}
      />
    ),
    actions: (
      <FavoriteButton projectId={projectId} target={entryReference(entry.ref)} name={entry.name} size="md" />
    ),
    menu: (
      <EntryMenu
        key={key}
        projectId={projectId}
        trail={trail}
        entry={entry}
        onRename={() => title.current?.rename()}
      />
    ),
    inspector: (
      <Inspector projectId={projectId} directory={folder.ref} directoryName={folder.name} entry={entry} />
    ),
    children: (
      <FileStage
        key={stableKey(entry)}
        projectId={projectId}
        directory={folder.ref}
        entry={entry}
        composing={composing}
      />
    ),
  };
};
