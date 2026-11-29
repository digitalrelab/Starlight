import type { FileId } from "@starlight/client";
import { Skeleton } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useStarlight } from "#renderer/lib/context.ts";
import { reveal } from "#renderer/lib/reveal.ts";
import { renditionUrl } from "#shared/renditions.ts";
import { IMAGE_UNAVAILABLE } from "./chat-image-stage.tsx";
import type { RenderImage } from "./generated-image.tsx";

const HEIGHT = 144;
const MAX_RATIO = 2.5;
const MIN_RATIO = 0.5;
const SQUARE = { width: 1, height: 1 };

interface Props {
  readonly chatId: string;
  readonly imageId: FileId;
  readonly onOpen: (imageId: FileId) => void;
}

const SentImage = ({ chatId, imageId, onOpen }: Props) => {
  const { queries } = useStarlight();
  const { data: source, isError } = useQuery(queries.chatImage(chatId, imageId));
  const [broken, setBroken] = useState(false);
  if (isError || broken) return <p className="text-sm text-danger">{IMAGE_UNAVAILABLE}</p>;
  const { width, height } = source?.dimensions ?? SQUARE;
  const ratio = Math.min(MAX_RATIO, Math.max(MIN_RATIO, width / height));
  return (
    <button
      type="button"
      aria-label="Open image"
      disabled={!source}
      onClick={() => onOpen(imageId)}
      className="group/image relative max-w-full overflow-hidden rounded-lg border border-default select-none focus-ring enabled:cursor-zoom-in"
      style={{ height: HEIGHT, aspectRatio: ratio }}
    >
      <Skeleton className="absolute inset-0 rounded-none group-has-data-loaded/image:hidden" />
      {source ? (
        <img
          src={renditionUrl(source.token, HEIGHT * Math.max(ratio, 1 / ratio) * window.devicePixelRatio)}
          alt=""
          decoding="async"
          draggable={false}
          onLoad={reveal}
          onError={() => setBroken(true)}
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
