import { File02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { EntryRef, Repository, RepositoryChange } from "@starlight/client";
import { IconButton, Input } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { type ReactNode, use, useEffect, useEffectEvent, useState } from "react";
import type { ChangesItem } from "#renderer/features/navigation/changes-search.ts";
import { EntryLinkContext } from "#renderer/features/references/entry-link-context.ts";
import { ReviewSettings } from "#renderer/features/repositories/review-settings.tsx";
import { useRepository } from "#renderer/features/repositories/use-repository.ts";
import { ViewerFrame } from "#renderer/features/viewer/viewer-frame.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { formatNumber } from "#renderer/lib/format.ts";
import { ChangeContentsView } from "./change-contents.tsx";
import { ChangeList } from "./change-list.tsx";
import { changesIn, rowsIn, toLeaf, treeOf } from "./change-tree.ts";
import { useChange, useChanges } from "./use-changes.ts";
import { useOpenFolders } from "./use-open-folders.ts";

const NO_CHANGES: ReadonlyArray<RepositoryChange> = [];

const Message = ({ children }: { readonly children: ReactNode }) => (
  <div className="flex size-full items-center justify-center p-6">
    <div className="flex max-h-full w-80 max-w-full flex-col gap-3">{children}</div>
  </div>
);

const OpenButton = ({ entry }: { readonly entry: EntryRef }) => {
  const { queries } = useStarlight();
  const { data: opened } = useQuery(queries.openedFile(entry));
  const linkOf = use(EntryLinkContext);
  const link = opened && linkOf(opened);
  return link ? (
    <IconButton
      label={opened.entry.kind === "directory" ? "Open Folder" : "Open File"}
      icon={File02Icon}
      render={<Link {...link} state={{ closesToPrevious: true }} />}
    />
  ) : null;
};

interface ShownProps {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly change: RepositoryChange;
}

const ShownChange = ({ projectId, directory, change }: ShownProps) => {
  const details = useChange(projectId, directory, change.path);
  return (
    <>
      <header className="flex h-11 shrink-0 items-center gap-2 border-b border-default pr-2 pl-4">
        <span title={change.path} className="mr-auto min-w-0 truncate select-text">
          {change.path}
        </span>
        {details && change.type !== "deleted" ? <OpenButton entry={details.ref} /> : null}
      </header>
      <div className="min-h-0 flex-1">
        {details ? <ChangeContentsView change={change} contents={details.contents} /> : null}
      </div>
    </>
  );
};

const Status = ({ repository }: { readonly repository: Repository | null }) => {
  if (!repository) return <p className="text-center text-subtle">Can’t find this repository</p>;
  const { status } = repository;
  switch (status._tag) {
    case "Blocked":
      return <ReviewSettings repository={repository} settings={status.settings} />;
    case "Checking":
      return <p className="text-center text-subtle">Checking for changes…</p>;
    case "Failed":
      return <p className="text-center text-danger">{status.message}</p>;
    case "Checked":
      return status.total === 0 ? <p className="text-center text-subtle">No changes</p> : null;
  }
};

interface Props {
  readonly projectId: string;
  readonly item: ChangesItem;
  readonly backTo: string;
  readonly onShow: (item: ChangesItem) => void;
  readonly onClose: () => void;
}

export const ChangesViewer = ({ projectId, item, backTo, onShow, onClose }: Props) => {
  const { directory, path: shown } = item;
  const repository = useRepository(projectId, directory);
  const changes = useChanges(projectId, directory) ?? NO_CHANGES;
  const [query, setQuery] = useState("");
  const tree = treeOf(changes);
  const { isOpen, toggle } = useOpenFolders(tree, changes.length, shown);

  const wanted = query.trim().toLowerCase();
  const listed = changesIn(tree).filter(({ path }) => path.toLowerCase().includes(wanted));
  const rows =
    wanted === "" ? rowsIn(tree, isOpen) : listed.map((change) => ({ ...toLeaf(change), depth: 0 }));
  const index = listed.findIndex(({ path }) => path === shown);
  const previous = listed[index - 1];
  const next = listed[index + 1];
  const change = changes.find(({ path }) => path === shown);
  const show = (path: string) => onShow({ directory, path });

  const choosing = shown === undefined && changes.length > 0;
  const showFirst = useEffectEvent(() => {
    const first = rows.find((row) => row._tag === "Change");
    if (first) show(first.change.path);
  });
  useEffect(() => {
    if (choosing) showFirst();
  }, [choosing]);

  return (
    <ViewerFrame
      backTo={backTo}
      title={
        <>
          <span className="shrink-0">Uncommitted changes</span>
          {repository ? (
            <span className="truncate font-normal text-subtle tabular-nums">
              {repository.name} · {formatNumber(changes.length)}
            </span>
          ) : null}
        </>
      }
      pager={
        changes.length > 1
          ? {
              onPrevious: previous && (() => show(previous.path)),
              onNext: next && (() => show(next.path)),
            }
          : null
      }
      onClose={onClose}
    >
      {changes.length > 0 ? (
        <div className="flex h-full">
          <nav aria-label="Changes" className="flex w-72 shrink-0 flex-col border-r border-default">
            <div className="flex flex-col gap-2 p-2">
              <Input
                type="search"
                aria-label="Filter changes"
                placeholder="Filter changes"
                value={query}
                onValueChange={setQuery}
              />
              {repository?.limitedTo ? (
                <p className="truncate px-2 text-sm text-subtle">Only changes in {repository.limitedTo}</p>
              ) : null}
            </div>
            {rows.length > 0 ? (
              <ChangeList rows={rows} shown={shown} onShow={show} onToggle={toggle} />
            ) : (
              <p className="px-4 py-1 text-sm text-subtle">No matches</p>
            )}
          </nav>
          <div className="flex min-w-0 flex-1 flex-col">
            {change ? (
              <ShownChange key={change.path} projectId={projectId} directory={directory} change={change} />
            ) : (
              <Message>
                <p className="text-center text-subtle">
                  {shown === undefined ? "Choose a change to see it" : "This has no uncommitted changes now"}
                </p>
              </Message>
            )}
          </div>
        </div>
      ) : repository === undefined ? null : (
        <Message>
          <Status repository={repository} />
        </Message>
      )}
    </ViewerFrame>
  );
};
