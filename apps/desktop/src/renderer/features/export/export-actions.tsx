import {
  type Entry,
  type EntryRef,
  type FileId,
  type FileSource,
  fileKindOf,
  fileNameOf,
  isWebDocument,
} from "@starlight/client";
import { ExportIcon } from "@starlight/icons";
import { IconButton, type IconButtonProps, Menu } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { splitName } from "#renderer/features/files/entry-name.tsx";
import { fetchFile } from "#renderer/features/files/fetch-file.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatPageFormats, documentFormats, imageFormats, projectPageFormats } from "./export-formats.ts";
import { type ExportRequest, exportRequest } from "./export-request.ts";
import { markdownDocument } from "./markdown-document.tsx";

const LABEL = "Export…";

const IMAGE_NAME = "Image";

interface ButtonProps extends Pick<IconButtonProps, "size"> {
  readonly request: ExportRequest | null;
}

const ExportButton = ({ request, ...props }: ButtonProps) => (
  <IconButton
    {...props}
    icon={ExportIcon}
    label={LABEL}
    disabled={!request}
    onClick={() => exportRequest.set(request)}
  />
);

interface ChatFileProps extends Pick<IconButtonProps, "size"> {
  readonly chatId: string;
  readonly projectId: string;
  readonly file: FileId;
}

interface PageProps extends ChatFileProps {
  readonly title: string;
}

export const ExportPageButton = ({ chatId, projectId, file, title, ...props }: PageProps) => {
  const { queries } = useStarlight();
  const { data: source } = useQuery(queries.chatFile(chatId, file));
  return (
    <ExportButton
      {...props}
      request={
        source
          ? {
              projectId,
              name: fileNameOf(title),
              directory: null,
              formats: chatPageFormats(source.token, { chatId, file }),
            }
          : null
      }
    />
  );
};

export const ExportImageButton = ({ chatId, projectId, file, ...props }: ChatFileProps) => (
  <ExportButton
    {...props}
    request={{ projectId, name: IMAGE_NAME, directory: null, formats: imageFormats({ chatId, file }) }}
  />
);

interface EntryProps {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly entry: Entry;
}

const isMarkdown = ({ name }: Entry) => fileKindOf(name) === "markdown";

export const canExport = (entry: Entry) =>
  entry.kind === "file" && (isWebDocument(entry.name) || isMarkdown(entry));

const formatsOf = async (entry: Entry, source: FileSource) => {
  if (!isMarkdown(entry)) return projectPageFormats(source.token);
  const text = await (await fetchFile(source)).text();
  return documentFormats(source.token, await markdownDocument(text, splitName(entry).stem));
};

export const ExportEntryItem = ({ projectId, directory, entry }: EntryProps) => {
  const { queries, queryClient } = useStarlight();
  const open = useMutation({
    mutationFn: async () =>
      formatsOf(entry, await queryClient.fetchQuery(queries.fileSource(projectId, directory, entry))),
    onSuccess: (formats) => exportRequest.set({ projectId, name: splitName(entry).stem, directory, formats }),
    meta: { failure: "Couldn’t export the file" },
  });
  return (
    <Menu.Item icon={ExportIcon} onClick={() => open.mutate()}>
      {LABEL}
    </Menu.Item>
  );
};
