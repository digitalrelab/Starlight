import { type Entry, entryReference } from "@starlight/client";
import { PencilSquareIcon, TrashIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import type { TrailOf } from "#renderer/features/files/contents.ts";
import { pathIn } from "#renderer/features/navigation/folder-names.ts";
import { entryMention } from "#renderer/features/references/entry-mention.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { ShowEntryInFileManagerItem } from "#renderer/lib/file-manager.tsx";
import { AskAgentMenuItem } from "./ask-agent.tsx";

interface Props {
  readonly projectId: string;
  readonly entry: Entry;
  readonly trailOf: TrailOf;
  readonly readEntries: () => ReadonlyArray<Entry>;
  readonly onRename: () => void;
  readonly onTrash: () => void;
}

const isLinkable = ({ kind }: Entry) => kind === "file" || kind === "directory";

type AskAgentProps = Pick<Props, "projectId" | "trailOf" | "readEntries">;

const AskAgentAboutEntries = ({ projectId, trailOf, readEntries }: AskAgentProps) => {
  const { queries } = useStarlight();
  const { data: project } = useQuery(queries.project(projectId));
  const readMentions =
    project &&
    (() =>
      readEntries()
        .filter(isLinkable)
        .map((entry) => entryMention(entry, pathIn(project, trailOf(entry), entry))));
  return <AskAgentMenuItem projectId={projectId} readMentions={readMentions} />;
};

export const EntryMenuItems = ({ projectId, entry, trailOf, readEntries, onRename, onTrash }: Props) => (
  <>
    <Menu.Item icon={PencilSquareIcon} onClick={onRename}>
      Rename
    </Menu.Item>
    {isLinkable(entry) ? (
      <>
        <FavoriteMenuItem projectId={projectId} target={entryReference(entry.ref)} />
        <AskAgentAboutEntries projectId={projectId} trailOf={trailOf} readEntries={readEntries} />
      </>
    ) : null}
    <Menu.Separator />
    <ShowEntryInFileManagerItem entry={entry.ref} />
    <Menu.Separator />
    <Menu.Item icon={TrashIcon} onClick={onTrash}>
      Move to Trash
    </Menu.Item>
  </>
);
