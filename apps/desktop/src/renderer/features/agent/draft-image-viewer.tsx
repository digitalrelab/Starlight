import { imageLabel } from "@starlight/client";
import { pagerFor } from "#renderer/features/viewer/pager-for.ts";
import { ViewerFrame } from "#renderer/features/viewer/viewer-frame.tsx";
import { StagedImage } from "./chat-image-stage.tsx";
import type { DraftImage } from "./draft-images.ts";

interface Props {
  readonly images: ReadonlyArray<DraftImage>;
  readonly imageId: string;
  readonly onShow: (id: string) => void;
  readonly onClose: () => void;
}

export const DraftImageViewer = ({ images, imageId, onShow, onClose }: Props) => {
  const index = images.findIndex(({ id }) => id === imageId);
  const image = images[index];
  if (!image) return null;
  const label = imageLabel(index);
  return (
    <ViewerFrame
      backTo="Message"
      title={label}
      pager={pagerFor(images, index, ({ id }) => onShow(id))}
      onClose={onClose}
    >
      <StagedImage url={image.url} label={label} />
    </ViewerFrame>
  );
};
