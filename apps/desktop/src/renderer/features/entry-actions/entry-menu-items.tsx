import { type Entry, entryReference } from "@starlight/client";
import { PencilSquareIcon, TrashIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import type { TrailOf } from "#renderer/features/files/contents.ts";
import { pathIn } from "#renderer/features/navigation/folder-names.ts";
import { entryMention } from "#renderer/features/references/entry-mention.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { AskAgentMenuItem } from "./ask-agent.tsx";
import { SystemMenuItems } from "./system-menu-items.tsx";

interface Props {
  readonly projectId: string;
  readonly entry: Entry;
  readonly trailOf: TrailOf;
  readonly readEntries: () => ReadonlyArray<Entry>;
  readonly onRename: () => void;
  readonly onTrash: () => void;
}

const isLinkable = ({ kind }: Entry) => kind === "file" || kind === "directory";

export const EntryMenuItems = ({ projectId, entry, trailOf, readEntries, onRename, onTrash }: Props) => {
  const { queries } = useStarlight();
  const { data: project } = useQuery(queries.project(projectId));
  const pathOf = (each: Entry) => (project ? pathIn(project, trailOf(each), each) : null);
  const targetOf = (each: Entry) => ({ ref: each.ref, kind: each.kind, relativePath: pathOf(each) });
  const readMentions =
    project &&
    (() =>
      readEntries()
        .filter(isLinkable)
        .map((each) => entryMention(each, pathOf(each))));
  return (
    <>
      <Menu.Item icon={PencilSquareIcon} onClick={onRename}>
        Rename
      </Menu.Item>
      {isLinkable(entry) ? (
        <>
          <FavoriteMenuItem projectId={projectId} target={entryReference(entry.ref)} />
          <AskAgentMenuItem projectId={projectId} readMentions={readMentions} />
        </>
      ) : null}
      <Menu.Separator />
      <SystemMenuItems target={targetOf(entry)} readTargets={() => readEntries().map(targetOf)} />
      <Menu.Separator />
      <Menu.Item icon={TrashIcon} onClick={onTrash}>
        Move to Trash
      </Menu.Item>
    </>
  );
};
