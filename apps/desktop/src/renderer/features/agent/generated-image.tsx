import type { FileId, ImageState } from "@starlight/client";
import { ActionBar, cn, Skeleton } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { embedSize } from "#renderer/features/viewer/embed-look.tsx";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { reveal } from "#renderer/lib/reveal.ts";
import { fileUrl } from "#shared/files.ts";
import { ImageActions } from "./image-actions.tsx";

export const GENERATED_IMAGE = "Generated image";
const UNAVAILABLE = "Can’t open this image";
const SQUARE = { width: 1, height: 1 };

interface ImageProps {
  readonly chatId: string;
  readonly image: FileId;
}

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
    <div className="flex flex-col gap-2">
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
      <ActionBar.Root aria-label="Image actions">
        {image ? (
          <ImageActions button={ActionBar.Button} chatId={chatId} projectId={projectId} image={image} />
        ) : null}
      </ActionBar.Root>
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
