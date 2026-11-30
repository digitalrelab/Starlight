import { type ChangeContents, fileKindOf, type RepositoryChange } from "@starlight/client";
import { Hunks } from "#renderer/features/diffs/hunks.tsx";
import { Notice } from "#renderer/features/viewer/media.tsx";

const noticeOf = (contents: Exclude<ChangeContents, { readonly _tag: "Lines" }>) => {
  switch (contents._tag) {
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

interface Props {
  readonly change: RepositoryChange;
  readonly contents: ChangeContents;
}

export const ChangeContentsView = ({ change: { path, isFolder }, contents }: Props) => {
  if (contents._tag === "Lines" && contents.hunks.length > 0) return <Hunks hunks={contents.hunks} />;
  return (
    <Notice kind={isFolder ? "folder" : fileKindOf(path)}>
      {contents._tag === "Lines" ? "No lines to show" : noticeOf(contents)}
    </Notice>
  );
};
