import type { ImageMetadata } from "astro";

const images = import.meta.glob<ImageMetadata>("/src/assets/artwork/*.svg", {
  eager: true,
  import: "default",
});

export const artwork = (name: string) => {
  const image = images[`/src/assets/artwork/${name}.svg`];
  if (!image) throw new Error(`There's no artwork called ${name}.`);
  const { src, width, height } = image;
  return { src, width, height };
};
