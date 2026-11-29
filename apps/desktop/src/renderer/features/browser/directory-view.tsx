import type { Entry, EntryRef } from "@starlight/client";
import {
  type ComponentType,
  type MouseEvent,
  Suspense,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useState,
} from "react";
import { createSelection } from "#renderer/lib/selection.ts";
import { DirectoryFooter } from "./directory-footer.tsx";
import { itemIndexAt } from "./layouts/events.ts";
import type { LayoutProps } from "./layouts/types.ts";
import { useSuspenseListedEntries } from "./listed-entries.ts";
import { ListingActions } from "./listing-actions.tsx";
import { useLatest } from "#renderer/lib/use-latest.ts";
import { useNamingSlot } from "./naming/use-naming-slot.tsx";
import { selectionId, useFollow } from "./selection.ts";
import { useDoubleClick } from "./use-double-click.ts";
import { useDwell } from "./use-dwell.ts";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef | null;
  readonly layout: ComponentType<LayoutProps>;
  readonly shown: EntryRef | null;
  readonly onOpen: (entry: Entry) => void;
  readonly onIntent: (entry: Entry) => void;
}

export const DirectoryView = ({ projectId, directory, layout: Layout, shown, onOpen, onIntent }: Props) => {
  const entries = useSuspenseListedEntries(projectId, directory);
  const [selection] = useState(createSelection);
  const ids = entries.map(selectionId);
  useLayoutEffect(() => selection.setItems(ids), [selection, ids]);
  useFollow(selection, entries, shown);

  const [named, setNamed] = useState<EntryRef | null>(null);
  useFollow(selection, entries, named);
  const naming = useNamingSlot(projectId, directory, entries, setNamed);

  const scope = useLatest({ directory, entries, selection });
  const dwell = useDwell(onIntent);
  const intend = useEffectEvent((index: number) => dwell(entries[index]));
  useEffect(() => selection.subscribeFocus((index) => intend(index)), [selection]);
  const onHover = (index: number | null) => dwell(index === null ? undefined : entries[index]);

  const doubleClick = useDoubleClick(onOpen);
  const onClick = (event: MouseEvent) => {
    const index = itemIndexAt(event.target);
    const entry = index === null ? undefined : entries[index];
    if (entry) doubleClick.remember(entry);
  };

  const listing = (
    <div {...doubleClick.handlers} onClick={onClick} className="flex min-h-0 flex-1 flex-col">
      {entries.length === 0 && !naming ? (
        <div className="flex flex-1 items-center justify-center text-subtle">Empty folder</div>
      ) : (
        <Suspense fallback={<div className="flex-1" />}>
          <Layout
            projectId={projectId}
            directory={directory}
            entries={entries}
            selection={selection}
            naming={naming}
            scope={scope}
            onHover={onHover}
            onOpen={onOpen}
          />
        </Suspense>
      )}
      <DirectoryFooter
        projectId={projectId}
        directory={directory}
        selection={selection}
        total={entries.length}
      />
    </div>
  );

  return directory ? (
    <ListingActions projectId={projectId} directory={directory} entries={entries} selection={selection}>
      {listing}
    </ListingActions>
  ) : (
    listing
  );
};
