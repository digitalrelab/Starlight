import {
  type Crumb,
  type Entry,
  type EntryLocation,
  entryKey,
  entryReference,
  type LinkedEntry,
  stableKey,
} from "@starlight/client";
import { theaterOf } from "@starlight/ui";
import { useRef } from "react";
import { FavoriteButton } from "#renderer/features/favorites/favorite-controls.tsx";
import { FileTitle, type FileTitleHandle } from "#renderer/features/files/file-title.tsx";
import { Inspector } from "#renderer/features/inspector/inspector.tsx";
import { useIsComposing } from "#renderer/features/navigation/use-opened.ts";
import { useOtherProjectEntries } from "#renderer/features/projects/use-project-entries.ts";
import { EntryMenu } from "./entry-menu.tsx";
import { FileStage } from "./file-stage.tsx";
import { Notice } from "./media.tsx";
import { RevealButton } from "./reveal-button.tsx";

export interface ViewedEntry {
  readonly projectId: string;
  readonly trail: ReadonlyArray<Crumb>;
  readonly entry: Entry;
  readonly token: string | null;
  readonly browsable: boolean;
  readonly revealAt: EntryLocation | null;
}

export const viewedEntryOf = (linked: LinkedEntry | null | undefined): ViewedEntry | null | undefined => {
  if (!linked) return linked;
  const { location } = linked;
  return location && { ...linked, projectId: location.project, revealAt: location };
};

const UNAVAILABLE = { children: <Notice kind="other">This file isn’t available</Notice> };

export const useEntryView = (viewed: ViewedEntry | null | undefined) => {
  const title = useRef<FileTitleHandle>(null);
  const composing = useIsComposing();
  useOtherProjectEntries(viewed?.projectId ?? null);
  const folder = viewed?.trail.at(-1);
  if (viewed === undefined) return null;
  if (!viewed || !folder) return UNAVAILABLE;
  const { projectId, trail, entry, token, browsable, revealAt } = viewed;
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
    actions: browsable ? (
      <>
        {revealAt ? <RevealButton file={entry.ref} location={revealAt} /> : null}
        <FavoriteButton
          projectId={projectId}
          target={entryReference(entry.ref)}
          name={entry.name}
          size="md"
        />
      </>
    ) : null,
    menu: browsable ? (
      <EntryMenu
        key={key}
        projectId={projectId}
        trail={trail}
        entry={entry}
        onRename={() => title.current?.rename()}
      />
    ) : null,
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
