import type { FileId } from "@starlight/client";
import { clamp, Skeleton } from "@starlight/ui";
import { reveal } from "#renderer/lib/reveal.ts";
import { IMAGE_UNAVAILABLE, type RenderImage, SQUARE, useChatImage } from "./chat-image.ts";

const HEIGHT = 144;
const MIN_RATIO = 0.5;
const MAX_RATIO = 2.5;

interface Props {
  readonly chatId: string;
  readonly imageId: FileId;
  readonly onOpen: (imageId: FileId) => void;
}

const SentImage = ({ chatId, imageId, onOpen }: Props) => {
  const { url, dimensions, unavailable, onError } = useChatImage(chatId, imageId);
  if (unavailable) return <p className="text-sm text-danger">{IMAGE_UNAVAILABLE}</p>;
  const { width, height } = dimensions ?? SQUARE;
  return (
    <button
      type="button"
      aria-label="Open image"
      disabled={!url}
      onClick={() => onOpen(imageId)}
      className="group/image relative max-w-full overflow-hidden rounded-lg border border-default select-none focus-ring enabled:cursor-zoom-in"
      style={{ height: HEIGHT, aspectRatio: clamp(width / height, MIN_RATIO, MAX_RATIO) }}
    >
      <Skeleton className="absolute inset-0 rounded-none group-has-data-loaded/image:hidden" />
      {url ? (
        <img
          src={url}
          alt=""
          decoding="async"
          draggable={false}
          onLoad={reveal}
          onError={onError}
          className="absolute inset-0 size-full object-cover opacity-0 data-loaded:opacity-100"
        />
      ) : null}
    </button>
  );
};

export const sentImages =
  (chatId: string, onOpen: (imageId: FileId) => void): RenderImage =>
  (state) =>
    state._tag === "Ready" ? <SentImage chatId={chatId} imageId={state.file} onOpen={onOpen} /> : null;
