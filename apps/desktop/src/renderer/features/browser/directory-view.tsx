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
import { useNamingSlot } from "./naming/use-naming-slot.tsx";
import type { SortControl } from "./sorting.ts";
import { selectionId, useFollow } from "./selection.ts";
import { useDoubleClick } from "./use-double-click.ts";
import { useDwell } from "./use-dwell.ts";

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef | null;
  readonly contents: Contents;
  readonly layout: ComponentType<LayoutProps>;
  readonly needsMedia: boolean;
  readonly sort: SortControl;
  readonly shown: EntryRef | null;
  readonly empty: ReactNode;
  readonly background?: ReactNode;
  readonly onOpen: (entry: Entry) => void;
  readonly onIntent: (entry: Entry) => void;
}

export const DirectoryView = ({
  projectId,
  directory,
  contents,
  layout: Layout,
  needsMedia,
  sort,
  shown,
  empty,
  background,
  onOpen,
  onIntent,
}: Props) => {
  const { entries, media, folderOf, hasMore } = contents;
  const [selection] = useState(createSelection);
  const ids = entries.map(selectionId);
  useLayoutEffect(() => selection.setItems(ids), [selection, ids]);
  useFollow(selection, entries, shown);

  const [named, setNamed] = useState<EntryRef | null>(null);
  useFollow(selection, entries, named);
  const naming = useNamingSlot(projectId, directory, entries, setNamed);

  const scope = useLatest({ folderOf, entries, selection });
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

  const isLoading = needsMedia && !media;

  const listing = (
    <div {...doubleClick.handlers} onClick={onClick} className="flex min-h-0 flex-1 flex-col">
      {entries.length === 0 && !naming ? (
        <div className="flex flex-1 items-center justify-center text-subtle">{empty}</div>
      ) : isLoading ? (
        <div className="flex-1" />
      ) : (
        <Layout
          contents={contents}
          sort={sort}
          selection={selection}
          naming={naming}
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
      folderOf={folderOf}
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
