import type { Crumb, Entry, EntryLocation } from "@starlight/client";
import { ActionsMenu, theaterOf } from "@starlight/ui";
import { useRef } from "react";
import { EntryMenuItems } from "#renderer/features/entry-actions/entry-menu-items.tsx";
import { revealLink } from "#renderer/features/navigation/entry-links.ts";

interface Props {
  readonly projectId: string;
  readonly trail: ReadonlyArray<Crumb>;
  readonly entry: Entry;
  readonly revealAt: EntryLocation | null;
}

export const EntryMenu = ({ projectId, trail, entry, revealAt }: Props) => {
  const menu = useRef<HTMLDivElement>(null);
  return (
    <div ref={menu} className="contents">
      <ActionsMenu label="File actions">
        <EntryMenuItems
          projectId={projectId}
          entry={entry}
          trailOf={() => trail}
          folder={revealAt ? revealLink(entry.ref, revealAt) : undefined}
          finalFocus={() => menu.current && theaterOf(menu.current)}
        />
      </ActionsMenu>
    </div>
  );
};
