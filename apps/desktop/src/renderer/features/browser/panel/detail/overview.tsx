import type { Entry, EntryRef, ItemKind } from "@starlight/client";
import { Details } from "@starlight/ui";
import type { ReactNode } from "react";
import { selectionId } from "#renderer/features/browser/selection.ts";
import { KindIcon, itemKindOf, kindLabelOf } from "#renderer/features/files/kind-icon.tsx";
import { DetailsCard, InspectorCards } from "#renderer/features/inspector/cards.tsx";
import { formatItems, formatNumber, formatSize } from "#renderer/lib/format.ts";
import { type SelectionStore, useSelectedIds } from "#renderer/lib/selection.ts";
import { COVER, DetailPane, type DetailPaneProps } from "./pane.tsx";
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

interface OverviewProps extends DetailPaneProps {
  readonly title: string;
  readonly count?: string | undefined;
  readonly cover: ReactNode;
  readonly entries: ReadonlyArray<Entry>;
}

const Overview = ({ title, count, cover, entries, ...pane }: OverviewProps) => (
  <DetailPane {...pane} label={title}>
    <div className={COVER}>{cover}</div>
    <p className="flex min-h-6 shrink-0 items-center gap-2 px-1">
      <span className="truncate font-medium">{title}</span>
      {count ? <span className="ml-auto shrink-0 text-subtle tabular-nums">{count}</span> : null}
    </p>
    {entries.length > 0 ? (
      <InspectorCards>
        <Summary entries={entries} />
      </InspectorCards>
    ) : null}
  </DetailPane>
);

interface Props extends DetailPaneProps {
  readonly projectId: string;
  readonly directory: EntryRef | null;
  readonly directoryName: string;
  readonly entries: ReadonlyArray<Entry> | undefined;
  readonly selection: SelectionStore;
}

export const OverviewColumn = ({
  projectId,
  directory,
  directoryName,
  entries,
  selection,
  ...pane
}: Props) => {
  const ids = useSelectedIds(selection);
  const byId = new Map(entries?.map((entry) => [selectionId(entry), entry]));
  const selected = [...ids].flatMap((id) => byId.get(id) ?? []);
  const [first] = selected;
  return first ? (
    <Overview
      {...pane}
      title={selected.length === 1 ? first.name : formatItems(selected.length)}
      cover={<Pile projectId={projectId} directory={directory} entries={selected} width={pane.width} />}
      entries={selected}
    />
  ) : (
    <Overview
      {...pane}
      title={directoryName}
      count={entries && formatItems(entries.length)}
      cover={<KindIcon kind="folder" className="size-10" />}
      entries={entries ?? []}
    />
  );
};
