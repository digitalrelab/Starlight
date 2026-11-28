import type { Entry, EntryRef } from "@starlight/client";
import { Details } from "@starlight/ui";
import { type ReactNode, useDeferredValue } from "react";
import { type SelectionStore, selectionId, useSelectedIds } from "#renderer/features/browser/selection.ts";
import { type ItemKind, KindIcon, itemKindOf, kindLabelOf } from "#renderer/features/files/kind-icon.tsx";
import { DetailsCard, InspectorCards } from "#renderer/features/inspector/cards.tsx";
import { formatItems, formatNumber, formatSize } from "#renderer/lib/format.ts";
import { COVER, Pane, type PaneProps } from "./pane.tsx";
import { Pile } from "./pile.tsx";

const summarize = (entries: ReadonlyArray<Entry>) => {
  const counts = new Map<ItemKind, number>();
  let files = 0;
  let size = 0;
  for (const entry of entries) {
    const kind = itemKindOf(entry);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
    if (entry.kind !== "file") continue;
    files += 1;
    size += entry.size;
  }
  return { files, size, kinds: [...counts].sort(([, a], [, b]) => b - a) };
};

const Summary = ({ entries }: { readonly entries: ReadonlyArray<Entry> }) => {
  const { files, size, kinds } = summarize(entries);
  return (
    <DetailsCard>
      {files > 0 ? (
        <Details.Row label={files < entries.length ? "Size of files" : "Size"}>
          {formatSize(size)}
        </Details.Row>
      ) : null}
      <Details.Row label="Kinds">
        {kinds.map(([kind, count]) => (
          <span key={kind} className="flex items-center gap-1.5">
            <KindIcon kind={kind} size={14} className="shrink-0" />
            <span className="truncate">{kindLabelOf(kind)}</span>
            <span className="text-subtle tabular-nums">{formatNumber(count)}</span>
          </span>
        ))}
      </Details.Row>
    </DetailsCard>
  );
};

interface Props extends PaneProps {
  readonly projectId: string;
  readonly directory: EntryRef | null;
  readonly name: string;
  readonly entries: ReadonlyArray<Entry> | undefined;
  readonly selection: SelectionStore;
}

export const OverviewColumn = ({
  projectId,
  directory,
  name,
  entries,
  selection,
  elementId,
  width,
}: Props) => {
  const ids = useDeferredValue(useSelectedIds(selection));
  const byId = new Map(entries?.map((entry) => [selectionId(entry), entry]));
  const selected = [...ids].flatMap((id) => byId.get(id) ?? []);
  const [only] = selected;

  const view = (title: string, cover: ReactNode, shown: ReadonlyArray<Entry> | undefined, count?: string) => (
    <Pane elementId={elementId} width={width} label={title}>
      <div className={COVER}>{cover}</div>
      <p className="flex min-h-6 shrink-0 items-center gap-2 px-1">
        <span className="truncate font-medium">{title}</span>
        {count ? <span className="ml-auto shrink-0 text-subtle tabular-nums">{count}</span> : null}
      </p>
      {shown && shown.length > 0 ? (
        <InspectorCards>
          <Summary entries={shown} />
        </InspectorCards>
      ) : null}
    </Pane>
  );

  return only
    ? view(
        selected.length === 1 ? only.name : formatItems(selected.length),
        <Pile projectId={projectId} directory={directory} entries={selected} />,
        selected,
      )
    : view(
        name,
        <KindIcon kind="folder" className="size-10" />,
        entries,
        entries && formatItems(entries.length),
      );
};
