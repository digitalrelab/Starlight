import { imageReferenceKeyOf, imageLabel, imageReferenceUrl } from "@starlight/client";
import { type HostedLink, mentionChips } from "@starlight/markdown/editor";
import { useState } from "react";
import { HostPortals } from "#renderer/features/editor/host-portals.tsx";
import { ThumbnailIcon } from "#renderer/features/files/entry-icon.tsx";
import type { MentionChoice } from "#renderer/features/references/use-mentions.tsx";
import type { DraftImage } from "./draft-images.ts";
import { ImageChip } from "./image-chip.tsx";
import { REMOVED_IMAGE } from "./image-references.ts";

const CHOICE_ICON_SIZE = 16;

const isImageReference = (url: string) => imageReferenceKeyOf(url) !== undefined;

const choiceOf = ({ id, previewUrl }: DraftImage, index: number): MentionChoice => ({
  key: id,
  url: imageReferenceUrl(id),
  group: "Images",
  leading: <ThumbnailIcon kind="image" src={previewUrl} size={CHOICE_ICON_SIZE} />,
  label: imageLabel(index),
});

export const useImageReferences = (images: ReadonlyArray<DraftImage> | null) => {
  const [{ extension, hosts }] = useState(() => mentionChips(isImageReference));
  const render = ({ url, label }: HostedLink) => {
    if (!images) return <ImageChip label={label} />;
    const index = images.findIndex(({ id }) => id === imageReferenceKeyOf(url));
    const image = images[index];
    return image ? (
      <ImageChip label={imageLabel(index)} url={image.previewUrl} />
    ) : (
      <ImageChip label={REMOVED_IMAGE} unresolved={REMOVED_IMAGE} />
    );
  };
  return {
    extension,
    element: <HostPortals hosts={hosts} render={render} />,
    choices: images?.map(choiceOf),
  };
};
