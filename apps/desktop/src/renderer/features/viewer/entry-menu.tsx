import type { Crumb, Entry } from "@starlight/client";
import { ActionsMenu, theaterOf } from "@starlight/ui";
import { useRef, useState } from "react";
import { EntryMenuItems } from "#renderer/features/entry-actions/entry-menu-items.tsx";
import { TrashDialog } from "#renderer/features/entry-actions/trash-dialog.tsx";

interface Props {
  readonly projectId: string;
  readonly trail: ReadonlyArray<Crumb>;
  readonly entry: Entry;
  readonly onRename: () => void;
}

export const EntryMenu = ({ projectId, trail, entry, onRename }: Props) => {
  const menu = useRef<HTMLDivElement>(null);
  const [trashing, setTrashing] = useState(false);
  const trailOf = () => trail;
  return (
    <div ref={menu} className="contents">
      <ActionsMenu label="File actions">
        <EntryMenuItems
          projectId={projectId}
          entry={entry}
          trailOf={trailOf}
          readSelected={() => [entry]}
          onRename={onRename}
          onTrash={() => setTrashing(true)}
        />
      </ActionsMenu>
      <TrashDialog
        projectId={projectId}
        trailOf={trailOf}
        entries={trashing ? [entry] : []}
        onClose={() => setTrashing(false)}
        finalFocus={() => menu.current && theaterOf(menu.current)}
      />
    </div>
  );
};
