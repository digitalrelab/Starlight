import type { FileId, ImageState } from "@starlight/client";
import { cn, Skeleton } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { embedSize } from "#renderer/features/viewer/embed-look.tsx";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { reveal } from "#renderer/lib/reveal.ts";
import { fileUrl } from "#shared/files.ts";
import { GeneratedImageActions } from "./generated-image-actions.tsx";

export const GENERATED_IMAGE = "Generated image";
const UNAVAILABLE = "Can’t open this image";
const SQUARE = { width: 1, height: 1 };

interface StageProps {
  readonly chatId: string;
  readonly imageId: FileId;
}

export const GeneratedImageStage = ({ chatId, imageId }: StageProps) => {
  const { queries } = useStarlight();
  const { data: source, isError } = useQuery(queries.chatImage(chatId, imageId));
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
  readonly state: Exclude<ImageState, { _tag: "Failed" }>;
  readonly onOpen: (imageId: FileId) => void;
}

const GeneratedImage = ({ chatId, projectId, state, onOpen }: Props) => {
  const { queries } = useStarlight();
  const imageId = state._tag === "Ready" ? state.file : null;
  const { data: source, isError } = useQuery(queries.chatImage(chatId, imageId));
  const [generatedHere] = useState(state._tag === "Generating");
  const [broken, setBroken] = useState(false);
  if (isError || broken) return <p className="text-sm text-danger">{UNAVAILABLE}</p>;
  const url = source && fileUrl(source.token);
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        aria-label={url ? "Open image" : "Generating image"}
        disabled={!url}
        onClick={() => imageId && onOpen(imageId)}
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
        {state._tag === "Generating" ? (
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
      <div role="group" aria-label="Image actions" className="-ml-1 flex h-control-sm gap-1">
        {state._tag === "Ready" ? (
          <GeneratedImageActions size="sm" chatId={chatId} projectId={projectId} imageId={state.file} />
        ) : null}
      </div>
    </div>
  );
};

export type RenderImage = (state: ImageState) => ReactNode;

export const generatedImages =
  (chatId: string, projectId: string | null, onOpen: (imageId: FileId) => void): RenderImage =>
  (state) =>
    state._tag === "Failed" ? (
      <p className="text-sm text-danger">{state.message}</p>
    ) : (
      <GeneratedImage chatId={chatId} projectId={projectId} state={state} onOpen={onOpen} />
    );
