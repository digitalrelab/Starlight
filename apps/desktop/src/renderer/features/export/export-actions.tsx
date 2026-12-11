import {
  type Entry,
  type EntryRef,
  entryTargetOf,
  type FileSource,
  fileKindOf,
  type GeneratedMediaType,
  fileNameOf,
  isWebDocument,
  mediaKindOf,
} from "@starlight/client";
import { ExportIcon, type IconProps } from "@starlight/icons";
import { IconButton, type IconButtonProps, Menu } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { splitName } from "#renderer/features/files/entry-name.tsx";
import { fetchFile, fetchPicture } from "#renderer/features/files/fetch-file.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import {
  type ChatImage,
  chatPageFormats,
  documentFormats,
  imageFormats,
  mediaFormats,
  projectPageFormats,
} from "./export-formats.ts";
import { type ExportRequest, exportRequest } from "./export-request.ts";
import { markdownDocument, type ReadImage } from "./markdown-document.tsx";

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

interface ChatFileProps extends ChatImage, Pick<IconButtonProps, "size"> {}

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

const imageRequest = ({ chatId, projectId, file }: ChatImage): ExportRequest => ({
  projectId,
  name: IMAGE_NAME,
  directory: null,
  formats: imageFormats({ chatId, file }),
});

export const ExportImageButton = ({ chatId, projectId, file, ...props }: ChatFileProps) => (
  <ExportButton {...props} request={imageRequest({ chatId, projectId, file })} />
);

interface MediaProps extends ChatFileProps {
  readonly name: string;
  readonly type: GeneratedMediaType;
  readonly icon: IconProps["icon"];
}

export const ExportMediaButton = ({ chatId, projectId, file, name, type, icon, ...props }: MediaProps) => (
  <ExportButton
    {...props}
    request={{ projectId, name, directory: null, formats: mediaFormats({ chatId, file }, type, icon) }}
  />
);

export const ExportImageItem = (image: ChatImage) => (
  <Menu.Item icon={ExportIcon} onClick={() => exportRequest.set(imageRequest(image))}>
    {LABEL}
  </Menu.Item>
);

interface EntryProps {
  readonly projectId: string;
  readonly directory: EntryRef;
  readonly entry: Entry;
}

const isMarkdown = ({ name }: Entry) => fileKindOf(name) === "markdown";

export const canExport = (entry: Entry) =>
  entry.kind === "file" && (isWebDocument(entry.name) || isMarkdown(entry));

export const ExportEntryItem = ({ projectId, directory, entry }: EntryProps) => {
  const { queries, queryClient } = useStarlight();
  const readImage: ReadImage = async (url) => {
    const target = entryTargetOf(url);
    if (!target) return null;
    const linked = await queryClient.fetchQuery(
      queries.linkedEntry({ _tag: "File", ref: entry.ref }, target),
    );
    return linked?.source && mediaKindOf(linked.entry.name) === "image"
      ? fetchPicture(linked.source, linked.entry.name)
      : null;
  };
  const formatsOf = async (source: FileSource) => {
    if (!isMarkdown(entry)) return projectPageFormats(source.token);
    const text = await (await fetchFile(source)).text();
    return documentFormats(await markdownDocument(text, splitName(entry).stem, readImage));
  };
  const open = useMutation({
    mutationFn: async () =>
      formatsOf(await queryClient.fetchQuery(queries.fileSource(projectId, directory, entry))),
    onSuccess: (formats) => exportRequest.set({ projectId, name: splitName(entry).stem, directory, formats }),
    meta: { failure: "Couldn’t export the file" },
  });
  return (
    <Menu.Item icon={ExportIcon} onClick={() => open.mutate()}>
      {LABEL}
    </Menu.Item>
  );
};
