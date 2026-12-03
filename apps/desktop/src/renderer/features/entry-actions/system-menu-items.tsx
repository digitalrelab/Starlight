import type { Entry } from "@starlight/client";
import { CopyIcon, ExternalLinkIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { copyText } from "#renderer/lib/clipboard.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { ShowEntryInFileManagerItem } from "#renderer/lib/file-manager.tsx";

interface Props {
  readonly entry: Entry;
  readonly readEntries: () => ReadonlyArray<Entry>;
}

const copyPaths = (entries: ReadonlyArray<Entry>) =>
  copyText(entries.map(({ ref }) => ref.id).join("\n"), "Couldn’t copy the path");

export const SystemMenuItems = ({ entry, readEntries }: Props) => {
  const { mutations } = useStarlight();
  const { mutate: open } = useMutation({
    ...mutations.openInDefaultApp(),
    meta: { failure: "Couldn’t open the file" },
  });
  return (
    <>
      {entry.kind === "file" ? (
        <Menu.Item icon={ExternalLinkIcon} onClick={() => open(entry.ref)}>
          Open in Default App
        </Menu.Item>
      ) : null}
      <ShowEntryInFileManagerItem entry={entry.ref} />
      <Menu.Item icon={CopyIcon} onClick={() => void copyPaths(readEntries())}>
        Copy Path
      </Menu.Item>
    </>
  );
};
