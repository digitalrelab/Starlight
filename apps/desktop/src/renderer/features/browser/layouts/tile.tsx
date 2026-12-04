import type { Media } from "@starlight/client";
import { CheckIcon, Icon, ImageIcon } from "@starlight/icons";
import { formatDuration } from "@starlight/media-player";
import { cn } from "@starlight/ui";
import { memo, type ReactNode } from "react";
import { renditionUrl } from "#shared/renditions.ts";
import { placeholderImage } from "#renderer/lib/placeholder.ts";
import { reveal } from "#renderer/lib/reveal.ts";
import { PlacedName } from "#renderer/features/files/entry-name.tsx";
import { UnsavedMark } from "#renderer/features/files/unsaved-mark.tsx";
import { KindIcon, itemKindOf } from "#renderer/features/files/kind-icon.tsx";
import { draggedStyle } from "#renderer/features/browser/moving/marks.ts";
import { dropTargetStyle } from "#renderer/lib/drop-target.ts";
import { type ItemProps, useItem } from "./events.ts";
import { useRendition } from "#renderer/features/files/use-rendition.ts";

export const TILE_INSET = 4;
const CAPTION_HEIGHT = 28;
export const TILE_CHROME = { width: TILE_INSET * 2, height: TILE_INSET * 2 + CAPTION_HEIGHT };

export const tileRenditionUrl = (media: Media, width: number, height: number) =>
  renditionUrl(
    media.token,
    Math.max(width - TILE_CHROME.width, height - TILE_CHROME.height) * window.devicePixelRatio,
  );

interface CellProps extends ItemProps {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
}

export const CHIP_GAP = 8;

const CHIP = "absolute flex items-center gap-2.5 rounded-md px-3";

export const DraftChip = ({
  top,
  left,
  width,
  height,
  children,
}: {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
  readonly children: ReactNode;
}) => (
  <div className={cn(CHIP, "bg-surface-sunken")} style={{ top, left, width, height }}>
    {children}
  </div>
);

export const FolderChip = memo(({ top, left, width, height, ...item }: CellProps) => {
  const { entry, location, field } = item;
  const { selected, props } = useItem(item, CHIP_GAP);
  return (
    <div
      {...props}
      title={entry.name}
      className={cn(
        CHIP,
        draggedStyle,
        dropTargetStyle,
        "cursor-interactive",
        selected
          ? "bg-selected text-selected hover:bg-selected-hovered"
          : "bg-surface-sunken hover:bg-neutral-subtle-hovered",
        entry.hidden && "opacity-50",
      )}
      style={{ top, left, width, height }}
    >
      <KindIcon kind="folder" />
      {field ?? <PlacedName entry={entry} location={location} />}
    </div>
  );
});

interface TileProps extends CellProps {
  readonly media: Media | undefined;
  readonly visible: boolean;
}

export const Tile = memo(({ media, top, left, width, height, visible, ...item }: TileProps) => {
  const { entry, location, field } = item;
  const kind = itemKindOf(entry);
  const { selected, props } = useItem(item);
  return (
    <div
      {...props}
      title={entry.name}
      className={cn(
        draggedStyle,
        "group absolute flex cursor-interactive flex-col",
        entry.hidden && "opacity-50",
      )}
      style={{ top, left, width, height, padding: TILE_INSET }}
    >
      <div
        className={cn(
          "group/rendition relative min-h-0 flex-1 overflow-hidden rounded-md bg-surface-sunken outline-2 outline-offset-2",
          selected
            ? "outline-(--border-color-selected) group-hover:outline-(--border-color-selected-hovered)"
            : "outline-transparent group-hover:outline-(--text-color-subtlest)",
        )}
      >
        {media ? (
          <>
            <Rendition
              url={tileRenditionUrl(media, width, height)}
              placeholder={media.placeholder}
              transparent={media.transparent}
              visible={visible}
            />
            {media.duration === null ? null : (
              <span className="absolute right-1.5 bottom-1.5 rounded-sm bg-black/60 px-1.5 text-xs text-white tabular-nums">
                {formatDuration(media.duration)}
              </span>
            )}
          </>
        ) : (
          <span className="absolute inset-0 flex items-center justify-center [container-type:size]">
            <KindIcon kind={kind} className="size-[clamp(1.25rem,20cqmin,2.5rem)]" />
          </span>
        )}
        {selected && (
          <>
            <span className="absolute inset-0 bg-selected-overlay/60" />
            <span className="absolute top-1.5 left-1.5 grid size-5 place-items-center rounded-full bg-selected-bold text-inverse shadow-sm">
              <Icon icon={CheckIcon} size={12} strokeWidth={2.5} />
            </span>
          </>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5 px-1 text-sm" style={{ height: CAPTION_HEIGHT }}>
        <KindIcon kind={kind} size={14} />
        {field ?? <PlacedName entry={entry} location={location} />}
        <UnsavedMark entry={entry} />
      </div>
    </div>
  );
});

interface RenditionProps {
  readonly url: string;
  readonly placeholder: string | null;
  readonly transparent: boolean;
  readonly visible: boolean;
}

const fade = "transition-opacity duration-150";
const underImage = cn(fade, "group-has-data-loaded/rendition:opacity-0");

const Rendition = ({ url, placeholder, transparent, visible }: RenditionProps) => {
  const { src, instant } = useRendition(url, visible);
  return (
    <>
      {placeholder ? (
        <div
          className={cn("absolute inset-0 bg-cover bg-center", underImage)}
          style={{ backgroundImage: placeholderImage(placeholder) }}
        />
      ) : (
        <Icon
          icon={ImageIcon}
          size={24}
          className={cn("absolute top-1/2 left-1/2 -translate-1/2 text-subtlest", underImage)}
        />
      )}
      {src && (
        <img
          src={src}
          alt=""
          decoding="async"
          data-loaded={instant ? "" : undefined}
          onLoad={reveal}
          className={cn(
            fade,
            "relative size-full opacity-0 data-loaded:opacity-100",
            transparent ? "object-contain p-3" : "object-cover",
          )}
        />
      )}
    </>
  );
};
