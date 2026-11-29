import type { FileId, ImageState } from "@starlight/client";
import { cn, Skeleton } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { embedSize } from "#renderer/features/viewer/embed-look.tsx";
import { Notice } from "#renderer/features/viewer/media.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { reveal } from "#renderer/lib/reveal.ts";
import { fileUrl } from "#shared/files.ts";
import { BouncingDots, DOT_TILE } from "./bouncing-dots.tsx";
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
  const [showsDots, setShowsDots] = useState(state._tag === "Generating");
  const [broken, setBroken] = useState(false);
  if (isError || broken) return <p className="text-sm text-danger">{UNAVAILABLE}</p>;
  const url = source && fileUrl(source.token);
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        aria-label={state._tag === "Generating" ? "Generating image" : "Open image"}
        disabled={!url}
        onClick={() => imageId && onOpen(imageId)}
        className="group/image relative overflow-hidden rounded-lg select-none focus-ring enabled:cursor-zoom-in"
        style={{ ...embedSize(source?.dimensions ?? SQUARE), maxWidth: source?.dimensions?.width }}
      >
        {showsDots ? (
          <BouncingDots className="absolute inset-0 size-full transition-opacity duration-900 group-has-data-loaded/image:opacity-0" />
        ) : (
          <Skeleton className="absolute inset-0 rounded-none group-has-data-loaded/image:hidden" />
        )}
        {url ? (
          <img
            src={url}
            alt=""
            decoding="async"
            draggable={false}
            onLoad={reveal}
            onError={() => setBroken(true)}
            onAnimationEnd={() => setShowsDots(false)}
            className={cn(
              "absolute inset-0 size-full object-contain opacity-0 data-loaded:opacity-100",
              showsDots && "data-loaded:dot-reveal",
            )}
            style={showsDots ? DOT_TILE : undefined}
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
