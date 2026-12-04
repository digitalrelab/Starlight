import type { Entry, EntryRef } from "@starlight/client";
import { useDwell } from "@starlight/ui";
import {
  type ComponentType,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useState,
} from "react";
import { createSelection } from "#renderer/lib/selection.ts";
import type { Contents } from "#renderer/features/files/contents.ts";
import { usePrefetchListedFile } from "#renderer/features/viewer/use-prefetch-entry.ts";
import { DirectoryFooter } from "./directory-footer.tsx";
import { itemAt } from "./layouts/events.ts";
import type { LayoutProps } from "./layouts/types.ts";
import { ListingActions } from "./listing-actions.tsx";
import { useLatest } from "#renderer/lib/use-latest.ts";
import type { Naming } from "./naming/session.ts";
import { useNamingSlot } from "./naming/use-naming-slot.tsx";
import type { SortControl } from "./sorting.ts";
import { selectionId, useFollow } from "./selection.ts";
import { useDoubleClick } from "./use-double-click.ts";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef | null;
  readonly contents: Contents;
  readonly naming: Naming | null;
  readonly layout: ComponentType<LayoutProps>;
  readonly sort: SortControl;
  readonly shown: EntryRef | null;
  readonly initialSelection: EntryRef | null;
  readonly empty: ReactNode;
  readonly background?: ReactNode;
  readonly onOpen: (entry: Entry) => void;
  readonly preloadFolder: (folder: EntryRef) => Promise<unknown>;
}

export const DirectoryView = ({
  projectId,
  directory,
  contents,
  naming,
  layout: Layout,
  sort,
  shown,
  initialSelection,
  empty,
  background,
  onOpen,
  preloadFolder,
}: Props) => {
  const { entries, trailOf, hasMore } = contents;
  const [selection] = useState(createSelection);
  const ids = entries.map(selectionId);
  useLayoutEffect(() => selection.setItems(ids), [selection, ids]);
  useFollow(selection, entries, shown);

  const [followed, setFollowed] = useState(initialSelection);
  useFollow(selection, entries, followed);
  const slot = useNamingSlot(projectId, directory, naming, entries, setFollowed);

  const scope = useLatest({ trailOf, entries, selection });
  const prefetchFile = usePrefetchListedFile(projectId, trailOf);
  const dwell = useDwell((entry: Entry) => {
    if (entry.kind === "directory") void preloadFolder(entry.ref);
    else prefetchFile(entry);
  });
  const intend = useEffectEvent((index: number) => dwell(entries[index]));
  useEffect(() => selection.subscribeFocus((index) => intend(index)), [selection]);
  const onHover = (index: number | null) => dwell(index === null ? undefined : entries[index]);

  const doubleClick = useDoubleClick(onOpen);
  const onClick = (event: MouseEvent) => {
    const hit = itemAt(event.target, entries);
    if (hit) doubleClick.remember(hit.item);
  };

  const listing = (
    <div {...doubleClick.handlers} onClick={onClick} className="flex min-h-0 flex-1 flex-col">
      {entries.length === 0 && !slot ? (
        <div className="flex flex-1 items-center justify-center text-subtle">{empty}</div>
      ) : (
        <Layout
          contents={contents}
          sort={sort}
          selection={selection}
          naming={slot}
          scope={scope}
          onHover={onHover}
          onOpen={onOpen}
        />
      )}
      <DirectoryFooter
        projectId={projectId}
        directory={directory}
        selection={selection}
        total={entries.length}
        hasMore={hasMore}
      />
    </div>
  );

  return directory || background ? (
    <ListingActions
      projectId={projectId}
      directory={directory}
      trailOf={trailOf}
      entries={entries}
      selection={selection}
      background={background}
    >
      {listing}
    </ListingActions>
  ) : (
    listing
  );
};
