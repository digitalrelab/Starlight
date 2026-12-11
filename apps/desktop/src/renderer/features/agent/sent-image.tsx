import {
  type Dimensions,
  type FileId,
  imageAt,
  imageLabel,
  imageReferenceKeyOf,
  type StoredImage,
} from "@starlight/client";
import type { RenderLink } from "@starlight/markdown";
import { cn, Skeleton, Tooltip } from "@starlight/ui";
import type { ReactNode } from "react";
import { KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { reveal } from "#renderer/lib/reveal.ts";
import { IMAGE_UNAVAILABLE, useChatImage } from "./chat-image.ts";
import { chatImageProps } from "./chat-image-target.ts";
import { ImageChip } from "./image-chip.tsx";
import { ImageNumber } from "./image-number.tsx";
import { canCrop, fitToFrame, FRAME, GAP, mosaicOf } from "./sent-image-layout.ts";

interface ImageProps {
  readonly chatId: string;
  readonly projectId: string;
  readonly image: StoredImage;
  readonly index: number;
  readonly cell?: Dimensions;
  readonly onOpen: (imageId: FileId) => void;
}

const TILE =
  "relative inline-block overflow-hidden rounded-md border border-default bg-surface-sunken select-none menu-ring";

const usePreview = (chatId: string, { file, preview = file }: StoredImage) => useChatImage(chatId, preview);

const SentImage = ({ chatId, projectId, image, index, cell, onOpen }: ImageProps) => {
  const { url, dimensions, unavailable, onError } = usePreview(chatId, image);
  const size = dimensions ?? FRAME;
  const style = cell ?? fitToFrame(size);
  const imageNumber = cell ? <ImageNumber index={index} /> : null;
  if (unavailable) {
    return (
      <Tooltip label={IMAGE_UNAVAILABLE}>
        <span role="img" aria-label={IMAGE_UNAVAILABLE} className={TILE} style={style}>
          <span className="absolute inset-0 grid place-items-center text-subtle">
            <KindIcon kind="image" size={16} />
          </span>
          {imageNumber}
        </span>
      </Tooltip>
    );
  }
  return (
    <button
      {...chatImageProps({ chatId, projectId, file: image.file })}
      type="button"
      aria-label={`Open ${imageLabel(index)}`}
      disabled={!url}
      onClick={() => onOpen(image.file)}
      className={cn(TILE, "group/image focus-ring enabled:cursor-zoom-in")}
      style={style}
    >
      <Skeleton className="absolute inset-0 rounded-none group-has-data-loaded/image:hidden" />
      {url ? (
        <img
          src={url}
          alt=""
          decoding="async"
          onLoad={reveal}
          onError={onError}
          className={cn(
            "absolute inset-0 size-full opacity-0 data-loaded:opacity-100",
            cell && canCrop(size, cell) ? "object-cover" : "object-scale-down",
          )}
        />
      ) : null}
      {imageNumber}
    </button>
  );
};

interface Props extends Pick<ImageProps, "chatId" | "projectId" | "onOpen"> {
  readonly images: ReadonlyArray<StoredImage>;
}

export const SentImages = ({ images, ...props }: Props) => {
  const [first] = images;
  if (first && images.length === 1) return <SentImage image={first} index={0} {...props} />;
  const { groups, inColumns } = mosaicOf(images);
  return (
    <div className={cn("flex", !inColumns && "flex-col")} style={{ gap: GAP }}>
      {groups.map(({ images: group, cell }) => (
        <div key={group[0]?.file} className={cn("flex", inColumns && "flex-col")} style={{ gap: GAP }}>
          {group.map((image) => (
            <SentImage key={image.file} image={image} index={images.indexOf(image)} cell={cell} {...props} />
          ))}
        </div>
      ))}
    </div>
  );
};

interface SentChipProps extends Pick<ImageProps, "chatId" | "projectId" | "image" | "onOpen"> {
  readonly label: ReactNode;
}

const SentImageChip = ({ chatId, projectId, image, label, onOpen }: SentChipProps) => {
  const { url, unavailable } = usePreview(chatId, image);
  return (
    <ImageChip
      label={label}
      url={unavailable ? undefined : url}
      menuTarget={unavailable ? undefined : chatImageProps({ chatId, projectId, file: image.file })}
      onClick={() => onOpen(image.file)}
    />
  );
};

export const sentImageLinks =
  ({ images, ...props }: Props): RenderLink =>
  ({ url, label }) => {
    const image = imageAt(images, imageReferenceKeyOf(url));
    return image && <SentImageChip {...props} image={image} label={label} />;
  };
