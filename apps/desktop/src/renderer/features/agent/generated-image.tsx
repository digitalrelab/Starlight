import type { FileId, ImageState } from "@starlight/client";
import { cn } from "@starlight/ui";
import { useState } from "react";
import { embedSize } from "#renderer/features/viewer/embed-look.tsx";
import { ExportImageButton } from "#renderer/features/export/export-actions.tsx";
import { reveal } from "#renderer/lib/reveal.ts";
import { DOT_TILE } from "./bouncing-dots.tsx";
import { IMAGE_UNAVAILABLE, type RenderImage, useChatImage } from "./chat-image.ts";
import { chatImageProps } from "./chat-image-target.ts";
import { LoadingPlaceholder } from "./loading-placeholder.tsx";

const SQUARE = { width: 1, height: 1 };

interface Props {
  readonly chatId: string;
  readonly projectId: string;
  readonly state: Exclude<ImageState, { _tag: "Failed" }>;
  readonly onOpen: (imageId: FileId) => void;
}

const GeneratedImage = ({ chatId, projectId, state, onOpen }: Props) => {
  const imageId = state._tag === "Ready" ? state.file : null;
  const { url, dimensions, unavailable, onError } = useChatImage(chatId, imageId);
  const [showsDots, setShowsDots] = useState(state._tag === "Generating");
  if (unavailable) return <p className="text-sm text-danger">{IMAGE_UNAVAILABLE}</p>;
  return (
    <div className="flex flex-col gap-2">
      <button
        {...(imageId && chatImageProps({ chatId, projectId, file: imageId }))}
        type="button"
        aria-label={state._tag === "Generating" ? "Generating image" : "Open image"}
        disabled={!url}
        onClick={() => imageId && onOpen(imageId)}
        className="group/loading relative overflow-hidden rounded-lg select-none focus-ring enabled:cursor-zoom-in"
        style={{ ...embedSize(dimensions ?? SQUARE), maxWidth: dimensions?.width }}
      >
        <LoadingPlaceholder showsDots={showsDots} />
        {url ? (
          <img
            src={url}
            alt=""
            decoding="async"
            onLoad={reveal}
            onError={onError}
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
          <ExportImageButton size="sm" chatId={chatId} projectId={projectId} file={state.file} />
        ) : null}
      </div>
    </div>
  );
};

export const generatedImages =
  (chatId: string, projectId: string, onOpen: (imageId: FileId) => void): RenderImage =>
  (state) =>
    state._tag === "Failed" ? (
      <p className="text-sm text-danger">{state.message}</p>
    ) : (
      <GeneratedImage chatId={chatId} projectId={projectId} state={state} onOpen={onOpen} />
    );
