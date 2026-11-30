import { imageLabel } from "@starlight/client";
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
  const previous = images[index - 1];
  const next = images[index + 1];
  const label = imageLabel(index);
  return (
    <ViewerFrame
      backTo="Message"
      title={label}
      pager={
        images.length > 1
          ? {
              onPrevious: previous && (() => onShow(previous.id)),
              onNext: next && (() => onShow(next.id)),
            }
          : null
      }
      onClose={onClose}
    >
      <StagedImage url={image.url} label={label} />
    </ViewerFrame>
  );
};
