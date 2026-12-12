import { type Entry, entryReference } from "@starlight/client";
import { PencilSquareIcon, TrashIcon } from "@starlight/icons";
import { type ConfirmDialogProps, Menu } from "@starlight/ui";
import type { LinkOptions } from "@tanstack/react-router";
import { canExport, ExportEntryItem } from "#renderer/features/export/export-actions.tsx";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import type { TrailOf } from "#renderer/features/files/contents.ts";
import { usePathIn } from "#renderer/features/navigation/folder-names.ts";
import { OpenMenuItems } from "#renderer/features/navigation/open-menu-items.tsx";
import { entryMention } from "#renderer/features/references/entry-mention.ts";
import { AskAgentMenuItem } from "./ask-agent.tsx";
import { requestRename, trashRequest } from "./entry-requests.ts";
import { SystemMenuItems } from "./system-menu-items.tsx";

interface Props {
  readonly projectId: string;
  readonly entry: Entry;
  readonly trailOf: TrailOf;
  readonly readEntries?: () => ReadonlyArray<Entry>;
  readonly open?: LinkOptions | undefined;
  readonly folder?: LinkOptions | undefined;
  readonly onRename?: () => void;
  readonly onTrash?: () => void;
  readonly finalFocus?: ConfirmDialogProps["finalFocus"];
}

export const isLinkable = ({ kind }: Entry) => kind === "file" || kind === "directory";

const exportDirectoryOf = (entry: Entry, trailOf: TrailOf) =>
  canExport(entry) ? trailOf(entry).at(-1)?.ref : undefined;

export const EntryMenuItems = ({
  projectId,
  entry,
  trailOf,
  readEntries,
  open,
  folder,
  onRename,
  onTrash,
  finalFocus,
}: Props) => {
  const readAll = readEntries ?? (() => [entry]);
  const pathInProject = usePathIn(projectId);
  const pathOf = (each: Entry) => pathInProject?.(trailOf(each), each) ?? null;
  const targetOf = (each: Entry) => ({ ...each, relativePath: pathOf(each) });
  const directory = trailOf(entry).at(-1)?.ref;
  const exportDirectory = exportDirectoryOf(entry, trailOf);
  const readMentions =
    pathInProject &&
    (() =>
      readAll()
        .filter(isLinkable)
        .map((each) => entryMention(each, pathOf(each))));
  const rename = onRename ?? (directory && (() => requestRename({ projectId, directory, entry })));
  const trash = onTrash ?? (() => trashRequest.set({ projectId, trailOf, entries: readAll(), finalFocus }));
  return (
    <OpenMenuItems open={open} folder={folder}>
      {rename ? (
        <Menu.Item icon={PencilSquareIcon} onClick={rename}>
          Rename
        </Menu.Item>
      ) : null}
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
      <SystemMenuItems target={targetOf(entry)} readTargets={() => readAll().map(targetOf)} />
      <Menu.Separator />
      <Menu.Item icon={TrashIcon} onClick={trash}>
        Move to Trash
      </Menu.Item>
    </OpenMenuItems>
  );
};
