import { imageReferenceKeyOf, imageLabel, imageReferenceUrl } from "@starlight/client";
import {
  type ActiveMention,
  createMentionCard,
  type HostedLink,
  mentionChips,
} from "@starlight/markdown/editor";
import { type ReadableStore, useStore } from "@starlight/store";
import { useState } from "react";
import { HostPortals } from "#renderer/features/editor/host-portals.tsx";
import { ThumbnailIcon } from "#renderer/features/files/entry-icon.tsx";
import { CARD_ICON_SIZE, CardBody } from "#renderer/features/references/mention-card.tsx";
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

interface ReferencedImage {
  readonly label: string;
  readonly url?: string;
  readonly unresolved?: string;
}

const imageOf = (images: ReadonlyArray<DraftImage> | null, { url, label }: HostedLink): ReferencedImage => {
  if (!images) return { label };
  const index = images.findIndex(({ id }) => id === imageReferenceKeyOf(url));
  const image = images[index];
  return image
    ? { label: imageLabel(index), url: image.previewUrl }
    : { label: REMOVED_IMAGE, unresolved: REMOVED_IMAGE };
};

interface ImageCardProps {
  readonly store: ReadableStore<ActiveMention | null>;
  readonly images: ReadonlyArray<DraftImage> | null;
}

const ImageCard = ({ store, images }: ImageCardProps) => {
  const mention = useStore(store);
  if (!mention) return null;
  const { label, url, unresolved } = imageOf(images, mention.link);
  return (
    <CardBody
      mention={mention}
      icon={<ThumbnailIcon kind="image" src={url} size={CARD_ICON_SIZE} />}
      name={label}
      detail={unresolved}
      openLabel={url && "Open image"}
    />
  );
};

export const useImageReferences = (images: ReadonlyArray<DraftImage> | null) => {
  const [card] = useState(createMentionCard);
  const [{ extension, hosts }] = useState(() => mentionChips(isImageReference, { card }));
  return {
    extension,
    element: (
      <>
        <HostPortals hosts={hosts} render={(link) => <ImageChip {...imageOf(images, link)} />} />
        <ImageCard store={card.store} images={images} />
      </>
    ),
    choices: images?.map(choiceOf),
  };
};
