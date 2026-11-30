import type { Entry, FileSource } from "@starlight/client";
import type { CSSProperties, ReactNode } from "react";
import { fittedSize } from "#renderer/lib/fitted-size.ts";
import { Audio, Picture, Video } from "./media.tsx";
import { embeddedPictureUrl, type PlayerPresentation } from "./presentation.ts";

const WIDEST_CHAT_TEXT = 816;
const MAX_HEIGHT = 480;
const UNKNOWN_DIMENSIONS = { width: 16, height: 9 };
const AUDIO_SIZE = { height: "18rem" };

export const COMPACT_AUDIO_SIZE = { height: "7.5rem" };

export interface Look {
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly enlarges?: boolean;
  readonly content: ReactNode;
}

export const embedSize = (dimensions: FileSource["dimensions"]) =>
  fittedSize(dimensions ?? UNKNOWN_DIMENSIONS, MAX_HEIGHT);

export const pictureLook = ({ name }: Entry, source: FileSource, label: string): Look => ({
  enlarges: true,
  style: { ...embedSize(source.dimensions), maxWidth: source.dimensions?.width },
  content: (
    <Picture
      key={source.token}
      name={label || name}
      source={source}
      url={embeddedPictureUrl(source, name, WIDEST_CHAT_TEXT)}
    />
  ),
});

export const playerLook = (
  presentation: PlayerPresentation,
  source: FileSource,
  { compactAudio = false } = {},
): Look =>
  presentation === "video"
    ? { style: embedSize(source.dimensions), content: <Video source={source} /> }
    : {
        className: "bg-neutral",
        style: compactAudio ? COMPACT_AUDIO_SIZE : AUDIO_SIZE,
        content: <Audio source={source} compact={compactAudio} />,
      };
