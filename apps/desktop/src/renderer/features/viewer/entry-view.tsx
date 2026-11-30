import { type Crumb, type Entry, entryKey, entryReference, stableKey } from "@starlight/client";
import { theaterOf } from "@starlight/ui";
import { FavoriteButton } from "#renderer/features/favorites/favorite-controls.tsx";
import { FileTitle } from "#renderer/features/files/file-title.tsx";
import { Inspector } from "#renderer/features/inspector/inspector.tsx";
import { FileStage } from "./file-stage.tsx";

interface Options {
  readonly projectId: string;
  readonly folder: Crumb;
  readonly entry: Entry;
  readonly token: string | null;
  readonly composing?: boolean;
}

export const entryView = ({ projectId, folder, entry, token, composing = false }: Options) => ({
  title: (
    <FileTitle
      key={entryKey(entry.ref)}
      projectId={projectId}
      directory={folder.ref}
      entry={entry}
      token={token}
      className="app-no-drag"
      finalFocus={theaterOf}
    />
  ),
  actions: (
    <FavoriteButton projectId={projectId} target={entryReference(entry.ref)} name={entry.name} size="md" />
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
});
