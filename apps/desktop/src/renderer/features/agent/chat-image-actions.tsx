import type { FileId } from "@starlight/client";
import { CopyButton, type IconButtonProps } from "@starlight/ui";
import { convertImage } from "#renderer/lib/convert-image.ts";
import { useReadChatImage } from "./chat-image.ts";
import { SaveToProjectButton } from "./save-to-project-button.tsx";

const PNG = "image/png";

interface ActionProps {
  readonly size: NonNullable<IconButtonProps["size"]>;
  readonly chatId: string;
  readonly imageId: FileId;
}

interface Props extends ActionProps {
  readonly projectId: string;
}

const CopyAction = ({ size, chatId, imageId }: ActionProps) => {
  const readImage = useReadChatImage();
  const readPng = async () => {
    const image = await readImage(chatId, imageId);
    return image.type === PNG ? image : convertImage(image, { type: PNG });
  };
  return (
    <CopyButton
      size={size}
      failure="Couldn’t copy the image"
      copy={() => navigator.clipboard.write([new ClipboardItem({ [PNG]: readPng() })])}
    />
  );
};

export const ChatImageActions = (props: Props) => (
  <>
    <SaveToProjectButton
      size={props.size}
      chatId={props.chatId}
      projectId={props.projectId}
      file={props.imageId}
      kind="image"
    />
    <CopyAction {...props} />
  </>
);
