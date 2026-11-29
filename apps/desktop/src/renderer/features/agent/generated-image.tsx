import { Copy01Icon, FolderDownloadIcon } from "@hugeicons-pro/core-stroke-rounded";
import type { FileId, ImageState } from "@starlight/client";
import { Button, type ButtonProps, cn, Icon, Skeleton, toastFailure, toasts } from "@starlight/ui";
import { useMutation, useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { useNewFileDirectory } from "#renderer/features/projects/project-memory.ts";
import { useOpenEntry } from "#renderer/features/references/use-follow-link.ts";
import { embedSize } from "#renderer/features/viewer/embed-look.tsx";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { reveal } from "#renderer/lib/reveal.ts";
import { fileUrl } from "#shared/files.ts";

export const GENERATED_IMAGE = "Generated image";
const UNAVAILABLE = "Can’t open this image";
const SQUARE = { width: 1, height: 1 };

const Action = (props: ButtonProps) => (
  <Button {...props} className="h-control-sm px-2 text-sm text-subtle" />
);

interface SaveProps {
  readonly chatId: string;
  readonly projectId: string;
  readonly image: FileId;
}

const SaveAction = ({ chatId, projectId, image }: SaveProps) => {
  const { queries, mutations } = useStarlight();
  const open = useOpenEntry();
  const { data: project } = useQuery(queries.project(projectId));
  const directory = useNewFileDirectory(project);
  const save = useMutation({
    ...mutations.saveChatImage(chatId, image),
    onSuccess: (saved) => {
      const toast = toasts.add({
        title: "Image saved to project",
        actionProps: {
          children: "Open",
          onClick: () => {
            toasts.close(toast);
            void open(saved);
          },
        },
      });
    },
    onError: (error) => toastFailure("Couldn’t save the image", error.message),
  });
  return (
    <Action
      disabled={directory === null || save.isPending}
      onClick={() => directory && save.mutate(directory)}
    >
      <Icon icon={FolderDownloadIcon} />
      Save to Project
    </Action>
  );
};

const copyImage = (url: string) =>
  navigator.clipboard.write([
    new ClipboardItem({ "image/png": fetch(url).then((response) => response.blob()) }),
  ]);

const CopyAction = ({ url }: { readonly url: string }) => {
  const copy = useMutation({
    mutationFn: () => copyImage(url),
    onSuccess: () => toasts.add({ title: "Image copied" }),
    onError: (error) => toastFailure("Couldn’t copy the image", error.message),
  });
  return (
    <Action disabled={copy.isPending} onClick={() => copy.mutate()}>
      <Icon icon={Copy01Icon} />
      Copy
    </Action>
  );
};

interface ImageProps {
  readonly chatId: string;
  readonly image: FileId;
}

export const ImageActions = ({
  chatId,
  projectId,
  image,
}: ImageProps & { readonly projectId: string | null }) => {
  const { queries } = useStarlight();
  const { data: source } = useQuery(queries.chatImage(chatId, image));
  return source ? (
    <>
      {projectId === null ? null : <SaveAction chatId={chatId} projectId={projectId} image={image} />}
      <CopyAction url={fileUrl(source.token)} />
    </>
  ) : null;
};

export const ImageStage = ({ chatId, image }: ImageProps) => {
  const { queries } = useStarlight();
  const { data: source, isError } = useQuery(queries.chatImage(chatId, image));
  const [broken, setBroken] = useState(false);
  if (isError || broken) return <Notice kind="image">{UNAVAILABLE}</Notice>;
  return source ? (
    <img
      src={fileUrl(source.token)}
      alt={GENERATED_IMAGE}
      draggable={false}
      onError={() => setBroken(true)}
      className="absolute inset-0 size-full object-scale-down"
    />
  ) : null;
};

interface Props {
  readonly chatId: string;
  readonly projectId: string | null;
  readonly image: FileId | null;
  readonly onOpen: (image: FileId) => void;
}

const GeneratedImage = ({ chatId, projectId, image, onOpen }: Props) => {
  const { queries } = useStarlight();
  const { data: source, isError } = useQuery(queries.chatImage(chatId, image));
  const [generatedHere] = useState(image === null);
  const [broken, setBroken] = useState(false);
  if (isError || broken) return <p className="text-sm text-danger">{UNAVAILABLE}</p>;
  const url = source && fileUrl(source.token);
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        aria-label={url ? "Open image" : "Generating image"}
        disabled={!url}
        onClick={() => image && onOpen(image)}
        className="group/image relative overflow-hidden rounded-lg select-none focus-ring enabled:cursor-zoom-in"
        style={{ ...embedSize(source?.dimensions ?? SQUARE), maxWidth: source?.dimensions?.width }}
      >
        <Skeleton
          className={cn(
            "absolute inset-0 rounded-none group-has-data-loaded/image:invisible",
            generatedHere &&
              "transition-[opacity,visibility] duration-700 group-has-data-loaded/image:opacity-0 motion-reduce:transition-none",
          )}
        />
        {image === null ? (
          <span className="absolute inset-0 grid place-items-center">
            <span className="chat-text shimmer-text">Generating image…</span>
          </span>
        ) : null}
        {url ? (
          <img
            src={url}
            alt=""
            decoding="async"
            draggable={false}
            onLoad={reveal}
            onError={() => setBroken(true)}
            className={cn(
              "absolute inset-0 size-full object-contain opacity-0 data-loaded:opacity-100",
              generatedHere &&
                "scale-105 blur-xl transition duration-700 ease-out data-loaded:scale-100 data-loaded:blur-none motion-reduce:transition-none",
            )}
          />
        ) : null}
      </button>
      <div className="-ml-2 flex h-control-sm items-center">
        {image ? <ImageActions chatId={chatId} projectId={projectId} image={image} /> : null}
      </div>
    </div>
  );
};

export type RenderImage = (state: ImageState) => ReactNode;

export const generatedImages =
  (chatId: string, projectId: string | null, onOpen: (image: FileId) => void): RenderImage =>
  (state) =>
    state._tag === "Failed" ? (
      <p className="text-sm text-danger">{state.message}</p>
    ) : (
      <GeneratedImage
        chatId={chatId}
        projectId={projectId}
        image={state._tag === "Ready" ? state.file : null}
        onOpen={onOpen}
      />
    );
