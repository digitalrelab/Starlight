import { Delete02Icon, PencilEdit02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type Entry, entryReference } from "@starlight/client";
import { Menu } from "@starlight/ui";
import { FavoriteMenuItem } from "#renderer/features/favorites/favorite-controls.tsx";
import type { TrailOf } from "#renderer/features/files/contents.ts";
import { AskAgentMenuItem } from "./ask-agent.tsx";

interface Props {
  readonly projectId: string;
  readonly entry: Entry;
  readonly trailOf: TrailOf;
  readonly readSelected: () => ReadonlyArray<Entry>;
  readonly onRename: () => void;
  readonly onTrash: () => void;
}

const isLinkable = ({ kind }: Entry) => kind === "file" || kind === "directory";

export const EntryMenuItems = ({ projectId, entry, trailOf, readSelected, onRename, onTrash }: Props) => (
  <>
    <Menu.Item icon={PencilEdit02Icon} onClick={onRename}>
      Rename
    </Menu.Item>
    {isLinkable(entry) ? (
      <>
        <FavoriteMenuItem projectId={projectId} target={entryReference(entry.ref)} />
        <AskAgentMenuItem
          projectId={projectId}
          trailOf={trailOf}
          readEntries={() => readSelected().filter(isLinkable)}
        />
      </>
    ) : null}
    <Menu.Separator />
    <Menu.Item icon={Delete02Icon} onClick={onTrash}>
      Move to Trash
    </Menu.Item>
  </>
);
