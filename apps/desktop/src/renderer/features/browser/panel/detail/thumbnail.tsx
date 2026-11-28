import type { Entry, Media } from "@starlight/client";
import { cn } from "@starlight/ui";
import { renditionUrl } from "#shared/renditions.ts";
import { KindIcon, itemKindOf } from "#renderer/features/files/kind-icon.tsx";

interface Props {
  readonly entry: Entry;
  readonly media: Media | undefined;
  readonly width: number;
  readonly className: string;
}

export const Thumbnail = ({ entry, media, width, className }: Props) =>
  media ? (
    <img
      src={renditionUrl(media.token, width * window.devicePixelRatio)}
      alt=""
      decoding="async"
      draggable={false}
      className={cn("size-full", className)}
    />
  ) : (
    <KindIcon kind={itemKindOf(entry)} className="size-10" />
  );
