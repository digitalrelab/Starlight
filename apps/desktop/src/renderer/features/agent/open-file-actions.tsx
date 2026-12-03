import type { Crumb, Entry, EntryRef } from "@starlight/client";
import { DocumentIcon } from "@starlight/icons";
import { ActionsMenu, IconButton } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { SystemMenuItems } from "#renderer/features/entry-actions/system-menu-items.tsx";
import { pathIn } from "#renderer/features/navigation/folder-names.ts";
import { useOpenItem } from "#renderer/features/navigation/use-opened.ts";
import { RevealButton } from "#renderer/features/viewer/reveal-button.tsx";
import { useStarlight } from "#renderer/lib/context.ts";

interface MenuProps {
  readonly projectId: string;
  readonly trail: ReadonlyArray<Crumb>;
  readonly entry: Entry;
}

const OpenFileMenu = ({ projectId, trail, entry }: MenuProps) => {
  const { queries } = useStarlight();
  const { data: project } = useQuery(queries.project(projectId));
  const relativePath = project ? pathIn(project, trail, entry) : null;
  return (
    <ActionsMenu label="File actions">
      <SystemMenuItems target={{ ref: entry.ref, kind: entry.kind, relativePath }} />
    </ActionsMenu>
  );
};

export const OpenFileActions = ({ file }: { readonly file: EntryRef }) => {
  const { queries } = useStarlight();
  const open = useOpenItem();
  const { data: opened } = useQuery(queries.openedFile(file));
  if (!opened?.location) return null;

  const { entry, location, trail, browsable } = opened;
  return (
    <>
      <IconButton
        label="Open File"
        icon={DocumentIcon}
        onClick={() => open({ _tag: "File", ref: entry.ref })}
      />
      {browsable ? <RevealButton file={entry.ref} location={location} /> : null}
      <OpenFileMenu projectId={location.project} trail={trail} entry={entry} />
    </>
  );
};
