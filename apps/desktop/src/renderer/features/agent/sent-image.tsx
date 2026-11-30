import { type Dimensions, type FileId, imageReferenceKeyOf, imageLabel } from "@starlight/client";
import type { RenderLink } from "@starlight/markdown";
import { cn, Skeleton } from "@starlight/ui";
import type { ReactNode } from "react";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { reveal } from "#renderer/lib/reveal.ts";
import { IMAGE_UNAVAILABLE, useChatImage } from "./chat-image.ts";
import { ImageChip } from "./image-chip.tsx";
import { ImageNumber } from "./image-number.tsx";
import { imageAt } from "./image-references.ts";
import { canCrop, fitToFrame, FRAME, GAP, mosaicOf } from "./sent-image-layout.ts";

interface ImageProps {
  readonly chatId: string;
  readonly imageId: FileId;
  readonly index: number;
  readonly cell?: Dimensions;
  readonly onOpen: (imageId: FileId) => void;
}

const SentImage = ({ chatId, imageId, index, cell, onOpen }: ImageProps) => {
  const { url, dimensions, unavailable, onError } = useChatImage(chatId, imageId);
  const size = dimensions ?? FRAME;
  return (
    <button
      type="button"
      aria-label={unavailable ? IMAGE_UNAVAILABLE : `Open ${imageLabel(index)}`}
      title={unavailable ? IMAGE_UNAVAILABLE : undefined}
      disabled={!url || unavailable}
      onClick={() => onOpen(imageId)}
      className="group/image relative overflow-hidden rounded-md border border-default bg-surface-sunken select-none focus-ring enabled:cursor-zoom-in"
      style={cell ?? fitToFrame(size)}
    >
      {unavailable ? (
        <span className="absolute inset-0 grid place-items-center text-subtle">
          <KindIcon kind="image" size={16} />
        </span>
      ) : (
        <Skeleton className="absolute inset-0 rounded-none group-has-data-loaded/image:hidden" />
      )}
      {url && !unavailable ? (
        <img
          src={url}
          alt=""
          decoding="async"
          draggable={false}
          onLoad={reveal}
          onError={onError}
          className={cn(
            "absolute inset-0 size-full opacity-0 data-loaded:opacity-100",
            cell && canCrop(size, cell) ? "object-cover" : "object-scale-down",
          )}
        />
      ) : null}
      {cell ? <ImageNumber index={index} /> : null}
    </button>
  );
};

interface Props extends Pick<ImageProps, "chatId" | "onOpen"> {
  readonly images: ReadonlyArray<FileId>;
}

export const SentImages = ({ images, ...props }: Props) => {
  const [first] = images;
  if (first && images.length === 1) return <SentImage imageId={first} index={0} {...props} />;
  const { groups, inColumns } = mosaicOf(images);
  return (
    <div className={cn("flex", !inColumns && "flex-col")} style={{ gap: GAP }}>
      {groups.map(({ images: group, cell }) => (
        <div key={group[0]} className={cn("flex", inColumns && "flex-col")} style={{ gap: GAP }}>
          {group.map((imageId) => (
            <SentImage
              key={imageId}
              imageId={imageId}
              index={images.indexOf(imageId)}
              cell={cell}
              {...props}
            />
          ))}
        </div>
      ))}
    </div>
  );
};

interface SentChipProps extends Pick<ImageProps, "chatId" | "imageId" | "onOpen"> {
  readonly label: ReactNode;
}

const SentImageChip = ({ chatId, imageId, label, onOpen }: SentChipProps) => {
  const { url, unavailable } = useChatImage(chatId, imageId);
  return <ImageChip label={label} url={unavailable ? undefined : url} onClick={() => onOpen(imageId)} />;
};

export const sentImageLinks =
  ({ chatId, images, onOpen }: Props): RenderLink =>
  ({ url, label }) => {
    const imageId = imageAt(images, imageReferenceKeyOf(url));
    return imageId && <SentImageChip chatId={chatId} imageId={imageId} label={label} onOpen={onOpen} />;
  };
