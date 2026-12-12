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
import { formatItems } from "#renderer/lib/format.ts";
import { AskAgentMenuItem } from "./ask-agent.tsx";
import { requestRename, requestTrash } from "./entry-requests.ts";
import { SystemMenuItems } from "./system-menu-items.tsx";

interface Props {
  readonly projectId: string;
  readonly entry: Entry;
  readonly entries?: ReadonlyArray<Entry>;
  readonly trailOf: TrailOf;
  readonly open?: LinkOptions | undefined;
  readonly folder?: LinkOptions | undefined;
  readonly onRename?: () => void;
  readonly finalFocus?: ConfirmDialogProps["finalFocus"];
}

export const isLinkable = ({ kind }: Entry) => kind === "file" || kind === "directory";

export const EntryMenuItems = ({
  projectId,
  entry,
  entries,
  trailOf,
  open,
  folder,
  onRename,
  finalFocus,
}: Props) => {
  const all = entries ?? [entry];
  const single = all.length === 1;
  const pathInProject = usePathIn(projectId);
  const pathOf = (each: Entry) => pathInProject?.(trailOf(each), each) ?? null;
  const directory = trailOf(entry).at(-1)?.ref;
  const exportDirectory = single && canExport(entry) ? directory : undefined;
  const linkable = all.filter(isLinkable);
  const readMentions = pathInProject && (() => linkable.map((each) => entryMention(each, pathOf(each))));
  const rename =
    single && (onRename ?? (directory && (() => requestRename({ projectId, directory, entry }))));
  const items = (
    <>
      {rename ? (
        <Menu.Item icon={PencilSquareIcon} onClick={rename}>
          Rename
        </Menu.Item>
      ) : null}
      {single && isLinkable(entry) ? (
        <FavoriteMenuItem projectId={projectId} target={entryReference(entry.ref)} />
      ) : null}
      {linkable.length > 0 ? <AskAgentMenuItem projectId={projectId} readMentions={readMentions} /> : null}
      <Menu.Separator />
      {exportDirectory ? (
        <ExportEntryItem projectId={projectId} directory={exportDirectory} entry={entry} />
      ) : null}
      <SystemMenuItems targets={all.map((each) => ({ ...each, relativePath: pathOf(each) }))} />
      {directory ? (
        <>
          <Menu.Separator />
          <Menu.Item
            icon={TrashIcon}
            onClick={() => requestTrash({ projectId, trailOf, entries: all, finalFocus })}
          >
            Move to Trash
          </Menu.Item>
        </>
      ) : null}
    </>
  );
  return single ? (
    <OpenMenuItems open={open} folder={folder}>
      {items}
    </OpenMenuItems>
  ) : (
    <Menu.Group>
      <Menu.GroupLabel>{formatItems(all.length)}</Menu.GroupLabel>
      {items}
    </Menu.Group>
  );
};
