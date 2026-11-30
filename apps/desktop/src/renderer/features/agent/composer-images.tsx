import { Cancel01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { imageLabel } from "@starlight/client";
import { Icon, IconButton } from "@starlight/ui";
import type { DraftImage } from "./draft-images.ts";
import { ImageNumber } from "./image-number.tsx";

const REMOVE_ICON_SIZE = 12;

interface Props {
  readonly images: ReadonlyArray<DraftImage>;
  readonly onOpen: (id: string) => void;
  readonly onRemove: (id: string) => void;
}

export const ComposerImages = ({ images, onOpen, onRemove }: Props) => (
  <ul aria-label="Images" className="flex flex-wrap gap-2 px-1">
    {images.map(({ id, url }, index) => (
      <li key={id} className="group/image relative size-16">
        <button
          type="button"
          aria-label={`Open ${imageLabel(index)}`}
          className="block size-full cursor-zoom-in overflow-hidden rounded-md border border-default focus-ring"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onOpen(id)}
        >
          <img src={url} alt="" decoding="async" draggable={false} className="size-full object-cover" />
          <ImageNumber index={index} />
        </button>
        <IconButton
          type="button"
          icon={<Icon icon={Cancel01Icon} size={REMOVE_ICON_SIZE} />}
          label={`Remove ${imageLabel(index)}`}
          className="absolute -top-1.5 -right-1.5 size-control-xs bg-surface-overlay opacity-0 shadow-float group-hover/image:opacity-100 focus-visible:opacity-100 highlighted:bg-surface-overlay"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onRemove(id)}
        />
      </li>
    ))}
  </ul>
);
