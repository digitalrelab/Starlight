import type { FileSource } from "@starlight/client";
import { MediaPlayer } from "@starlight/media-player";
import { cn } from "@starlight/ui";
import { type ReactNode, useState } from "react";
import { fileUrl } from "#shared/files.ts";
import { renditionUrl } from "#shared/renditions.ts";
import { type ItemKind, KindIcon } from "#renderer/features/files/kind-icon.tsx";
import { reveal } from "#renderer/lib/reveal.ts";
import { playerSettings } from "./player-settings.ts";

const PLACEHOLDER_PIXELS = 512;
const COVER_PIXELS = 1024;

const fill = "absolute inset-0 size-full object-contain";

interface NoticeProps {
  readonly kind: ItemKind;
  readonly children: ReactNode;
}

export const Notice = ({ kind, children }: NoticeProps) => (
  <div className="flex size-full flex-col items-center justify-center gap-3 text-subtle">
    <KindIcon kind={kind} size={40} />
    <p>{children}</p>
  </div>
);

interface PictureProps {
  readonly name: string;
  readonly source: FileSource;
  readonly url: string;
}

export const Picture = ({ name, source, url }: PictureProps) => {
  const [failed, setFailed] = useState(false);
  if (failed) return <Notice kind="image">Can’t open this image</Notice>;
  return (
    <div
      className="group/fitted absolute inset-0 m-auto"
      style={
        source.dimensions
          ? { maxWidth: source.dimensions.width, maxHeight: source.dimensions.height }
          : undefined
      }
    >
      <img
        src={renditionUrl(source.token, PLACEHOLDER_PIXELS)}
        alt=""
        draggable={false}
        className={cn(fill, "group-has-data-loaded/fitted:invisible")}
      />
      <img
        src={url}
        alt={name}
        decoding="async"
        draggable={false}
        onLoad={reveal}
        onError={() => setFailed(true)}
        className={cn(fill, "invisible data-loaded:visible")}
      />
    </div>
  );
};

const playbackFailure = (kind: "video" | "audio") => (
  <>
    <KindIcon kind={kind} size={40} />
    <p>Can’t play this {kind}</p>
  </>
);

interface PlaybackProps {
  readonly source: FileSource;
  readonly autoPlay?: boolean;
  readonly hasPageShortcuts?: boolean;
}

export const Video = ({ source, ...playback }: PlaybackProps) => (
  <MediaPlayer.Video
    {...playback}
    src={fileUrl(source.token)}
    settings={playerSettings}
    poster={renditionUrl(source.token, COVER_PIXELS)}
    failure={playbackFailure("video")}
    className="size-full"
  />
);

export const Audio = ({ source, ...playback }: PlaybackProps) => (
  <MediaPlayer.Audio
    {...playback}
    src={fileUrl(source.token)}
    cover={renditionUrl(source.token, COVER_PIXELS)}
    settings={playerSettings}
    failure={playbackFailure("audio")}
    className="size-full"
  />
);
