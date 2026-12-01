import type { ImageMetadata } from "astro";

const artwork = import.meta.glob<ImageMetadata>("/src/assets/artwork/*.svg", {
  eager: true,
  import: "default",
});

export type FileKind = "folder" | "image" | "video" | "pdf" | "markdown";

export interface ProjectFile {
  readonly name: string;
  readonly kind: FileKind;
  readonly blue?: boolean;
  readonly transparent?: boolean;
  readonly seconds?: number;
}

export const FILES: ReadonlyArray<ProjectFile> = [
  { name: "dunes.jpg", kind: "image" },
  { name: "tide.jpg", kind: "image", blue: true },
  { name: "cover.png", kind: "image" },
  { name: "night-bus.mp4", kind: "video", blue: true, seconds: 102 },
  { name: "poster-04.png", kind: "image" },
  { name: "still-014.png", kind: "image", blue: true },
  { name: "sphere.png", kind: "image", transparent: true },
  { name: "reef.png", kind: "image" },
  { name: "pattern.svg", kind: "image", blue: true },
  { name: "shoreline.mp4", kind: "video", seconds: 128 },
  { name: "ribbons.png", kind: "image" },
  { name: "brief.pdf", kind: "pdf" },
  { name: "bloom.png", kind: "image", transparent: true },
  { name: "drift.mp4", kind: "video", blue: true, seconds: 24 },
];

export const artworkOf = (file: string) => {
  const image = artwork[`/src/assets/artwork/${file.replace(/\.\w+$/, "")}.svg`];
  if (!image) throw new Error(`${file} has no artwork.`);
  const { src, width, height } = image;
  return { src, width, height };
};
