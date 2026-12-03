import { type Entry, entryReference, isWebDocument } from "@starlight/client";
import { PencilSquareIcon, TrashIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { ExportEntryItem } from "#renderer/features/export/export-actions.tsx";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import type { TrailOf } from "#renderer/features/files/contents.ts";
import { usePathIn } from "#renderer/features/navigation/folder-names.ts";
import { entryMention } from "#renderer/features/references/entry-mention.ts";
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

const exportDirectoryOf = (entry: Entry, trailOf: TrailOf) =>
  entry.kind === "file" && isWebDocument(entry.name) ? trailOf(entry).at(-1)?.ref : undefined;

export const EntryMenuItems = ({ projectId, entry, trailOf, readEntries, onRename, onTrash }: Props) => {
  const pathInProject = usePathIn(projectId);
  const pathOf = (each: Entry) => pathInProject?.(trailOf(each), each) ?? null;
  const targetOf = (each: Entry) => ({ ...each, relativePath: pathOf(each) });
  const exportDirectory = exportDirectoryOf(entry, trailOf);
  const readMentions =
    pathInProject &&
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
      {exportDirectory ? (
        <ExportEntryItem projectId={projectId} directory={exportDirectory} entry={entry} />
      ) : null}
      <SystemMenuItems target={targetOf(entry)} readTargets={() => readEntries().map(targetOf)} />
      <Menu.Separator />
      <Menu.Item icon={TrashIcon} onClick={onTrash}>
        Move to Trash
      </Menu.Item>
    </>
  );
};
