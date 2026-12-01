import type { Entry, EntryRef } from "@starlight/client";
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
import { DirectoryFooter } from "./directory-footer.tsx";
import { itemIndexAt } from "./layouts/events.ts";
import type { LayoutProps } from "./layouts/types.ts";
import { ListingActions } from "./listing-actions.tsx";
import { useLatest } from "#renderer/lib/use-latest.ts";
import type { Naming } from "./naming/session.ts";
import { useNamingSlot } from "./naming/use-naming-slot.tsx";
import type { SortControl } from "./sorting.ts";
import { selectionId, useFollow } from "./selection.ts";
import { useDoubleClick } from "./use-double-click.ts";
import { useDwell } from "#renderer/lib/use-dwell.ts";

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
  readonly onIntent: (entry: Entry) => void;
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
  onIntent,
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
