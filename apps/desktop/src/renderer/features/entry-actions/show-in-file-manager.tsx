import type { EntryRef } from "@starlight/client";
import { useMutation } from "@tanstack/react-query";
import { fileManagerName } from "#renderer/lib/bridge.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { ShowInFileManagerItem } from "#renderer/lib/file-manager.tsx";

const meta = { failure: `Couldn’t show the item in ${fileManagerName}` };

export const ShowEntryInFileManagerItem = ({ entry }: { readonly entry: EntryRef }) => {
  const { mutations } = useStarlight();
  const { mutate } = useMutation({ ...mutations.showInFileManager(), meta });
  return <ShowInFileManagerItem onClick={() => mutate(entry)} />;
};
