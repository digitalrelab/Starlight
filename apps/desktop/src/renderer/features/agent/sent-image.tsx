import { type FileId, imageKeyOf, imageLabel } from "@starlight/client";
import type { RenderLink } from "@starlight/markdown";
import { clamp, cn, Skeleton } from "@starlight/ui";
import type { CSSProperties, ReactNode } from "react";
import { reveal } from "#renderer/lib/reveal.ts";
import { IMAGE_UNAVAILABLE, SQUARE, useChatImage } from "./chat-image.ts";
import { ImageChip } from "./image-chip.tsx";
import { ImageNumber } from "./image-number.tsx";

const MIN_HEIGHT = 32;
const MAX_HEIGHT = 144;
const MIN_RATIO = 0.5;
const MAX_RATIO = 2.5;
const MAX_CROPPED_RATIO = 1.5;
const MAX_COLUMNS = 5;

const columnsFor = (count: number) => (count > MAX_COLUMNS ? Math.ceil(count / 2) : count);

const canCrop = ({ width, height }: typeof SQUARE) => {
  const shortest = Math.min(width, height);
  return shortest >= MAX_HEIGHT && Math.max(width, height) / shortest <= MAX_CROPPED_RATIO;
};

type OpenImage = (imageId: FileId) => void;

interface FrameProps {
  readonly image: ReturnType<typeof useChatImage>;
  readonly label: string;
  readonly className: string;
  readonly style?: CSSProperties;
  readonly cropped: boolean;
  readonly onOpen: () => void;
  readonly children?: ReactNode;
}

const Frame = ({
  image: { url, unavailable, onError },
  label,
  className,
  style,
  cropped,
  onOpen,
  children,
}: FrameProps) =>
  unavailable ? (
    <p className="text-sm text-danger">{IMAGE_UNAVAILABLE}</p>
  ) : (
    <button
      type="button"
      aria-label={`Open ${label}`}
      disabled={!url}
      onClick={onOpen}
      className={cn(
        "group/image relative overflow-hidden rounded-lg border border-default select-none focus-ring enabled:cursor-zoom-in",
        className,
      )}
      style={style}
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
          className={cn(
            "absolute inset-0 size-full opacity-0 data-loaded:opacity-100",
            cropped ? "object-cover" : "object-scale-down",
          )}
        />
      ) : null}
      {children}
    </button>
  );

interface ImageProps {
  readonly chatId: string;
  readonly imageId: FileId;
  readonly index: number;
  readonly onOpen: OpenImage;
}

const SingleImage = ({ chatId, imageId, index, onOpen }: ImageProps) => {
  const image = useChatImage(chatId, imageId);
  const { width, height } = image.dimensions ?? SQUARE;
  return (
    <Frame
      image={image}
      label={imageLabel(index)}
      className="max-w-full"
      style={{
        height: image.dimensions ? clamp(height, MIN_HEIGHT, MAX_HEIGHT) : MAX_HEIGHT,
        aspectRatio: clamp(width / height, MIN_RATIO, MAX_RATIO),
      }}
      cropped
      onOpen={() => onOpen(imageId)}
    />
  );
};

const Tile = ({ chatId, imageId, index, onOpen }: ImageProps) => {
  const image = useChatImage(chatId, imageId);
  return (
    <Frame
      image={image}
      label={imageLabel(index)}
      className="aspect-square bg-surface-sunken"
      cropped={canCrop(image.dimensions ?? SQUARE)}
      onOpen={() => onOpen(imageId)}
    >
      <ImageNumber index={index} />
    </Frame>
  );
};

interface Props {
  readonly chatId: string;
  readonly images: ReadonlyArray<FileId>;
  readonly onOpen: OpenImage;
}

export const SentImages = ({ chatId, images, onOpen }: Props) => {
  const Picture = images.length === 1 ? SingleImage : Tile;
  const columns = columnsFor(images.length);
  return (
    <div
      className="grid gap-1.5"
      style={{
        gridTemplateColumns:
          images.length === 1 ? undefined : `repeat(${columns}, minmax(0, ${MAX_HEIGHT}px))`,
      }}
    >
      {images.map((imageId, index) => (
        <Picture key={imageId} chatId={chatId} imageId={imageId} index={index} onOpen={onOpen} />
      ))}
    </div>
  );
};

interface SentChipProps extends Pick<ImageProps, "chatId" | "imageId" | "onOpen"> {
  readonly label: ReactNode;
}

const SentImageChip = ({ chatId, imageId, label, onOpen }: SentChipProps) => {
  const { url, unavailable } = useChatImage(chatId, imageId);
  return <ImageChip label={label} url={unavailable ? undefined : url} onOpen={() => onOpen(imageId)} />;
};

export const sentImageLinks =
  ({ chatId, images, onOpen }: Props): RenderLink =>
  ({ url, label }) => {
    const imageId = images[Number(imageKeyOf(url)) - 1];
    return imageId && <SentImageChip chatId={chatId} imageId={imageId} label={label} onOpen={onOpen} />;
  };
