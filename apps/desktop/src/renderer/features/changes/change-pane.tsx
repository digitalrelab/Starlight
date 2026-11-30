import { File02Icon } from "@hugeicons-pro/core-stroke-rounded";
import { type ChangeContents, type EntryRef, fileKindOf, type RepositoryChange } from "@starlight/client";
import { IconButton } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { use } from "react";
import { Hunks } from "#renderer/features/diffs/hunks.tsx";
import { EntryLinkContext } from "#renderer/features/references/entry-link-context.ts";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { useChangeDetails } from "./use-changes.ts";

const noticeOf = (contents: ChangeContents) => {
  switch (contents._tag) {
    case "Lines":
      return "No lines to show";
    case "Folder":
      return "Everything in this folder is new";
    case "Binary":
      return "Can’t show changes to this kind of file";
    case "TooLarge":
      return "These changes are too large to show";
    case "Failed":
      return contents.message;
  }
};

interface ContentsProps {
  readonly change: RepositoryChange;
  readonly contents: ChangeContents;
}

const Contents = ({ change: { path, type }, contents }: ContentsProps) =>
  contents._tag === "Lines" && contents.hunks.length > 0 ? (
    <Hunks hunks={contents.hunks} />
  ) : (
    <Notice kind={type === "addedFolder" ? "folder" : fileKindOf(path)}>{noticeOf(contents)}</Notice>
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

interface Props {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly change: RepositoryChange;
}

export const ChangePane = ({ projectId, directory, change }: Props) => {
  const details = useChangeDetails(projectId, directory, change.path);
  return (
    <>
      <header className="flex h-11 shrink-0 items-center gap-2 border-b border-default pr-2 pl-4">
        <span title={change.path} className="mr-auto min-w-0 truncate select-text">
          {change.path}
        </span>
        {details && change.type !== "deleted" ? <OpenButton entry={details.ref} /> : null}
      </header>
      <div className="min-h-0 flex-1">
        {details ? <Contents change={change} contents={details.contents} /> : null}
      </div>
    </>
  );
};
