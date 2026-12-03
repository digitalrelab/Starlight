import { type Entry, type EntryRef, type FileId, fileNameOf } from "@starlight/client";
import { ExportIcon } from "@starlight/icons";
import { IconButton, type IconButtonProps, Menu, toastFailure } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { splitName } from "#renderer/features/files/entry-name.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { exportRequest } from "./export-request.ts";

const LABEL = "Export…";

interface PageProps extends Pick<IconButtonProps, "size"> {
  readonly chatId: string;
  readonly projectId: string;
  readonly file: FileId;
  readonly title: string;
}

export const ExportPageButton = ({ chatId, projectId, file, title, ...props }: PageProps) => {
  const { queries } = useStarlight();
  const { data: source } = useQuery(queries.chatFile(chatId, file));
  return (
    <IconButton
      {...props}
      icon={ExportIcon}
      label={LABEL}
      disabled={!source}
      onClick={() => {
        if (!source) return;
        exportRequest.set({
          projectId,
          name: fileNameOf(title),
          directory: null,
          page: { token: source.token, origin: "chat" },
          chatFile: { chatId, file },
        });
      }}
    />
  );
};

interface EntryProps {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly entry: Entry;
}

export const ExportEntryItem = ({ projectId, directory, entry }: EntryProps) => {
  const { queries, queryClient } = useStarlight();
  return (
    <Menu.Item
      icon={ExportIcon}
      onClick={() =>
        queryClient.fetchQuery(queries.fileSource(projectId, directory, entry)).then(
          ({ token }) =>
            exportRequest.set({
              projectId,
              name: splitName(entry).stem,
              directory,
              page: { token, origin: "project" },
              chatFile: null,
            }),
          (error: Error) => toastFailure("Couldn’t export the file", error.message),
        )
      }
    >
      {LABEL}
    </Menu.Item>
  );
};
