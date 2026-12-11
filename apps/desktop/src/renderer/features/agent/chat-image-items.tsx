import { CopyIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { ExportImageItem } from "#renderer/features/export/export-actions.tsx";
import { useCopyChatImage } from "#renderer/features/export/chat-image-files.ts";
import type { ChatImage } from "#renderer/features/export/export-formats.ts";
import { copied } from "#renderer/lib/clipboard.ts";

export const ChatImageItems = ({ image }: { readonly image: ChatImage }) => {
  const copyImage = useCopyChatImage();
  const { mutate: copy } = useMutation({ mutationFn: copyImage, ...copied("Couldn’t copy the image") });
  return (
    <>
      <Menu.Item icon={CopyIcon} onClick={() => copy(image)}>
        Copy Image
      </Menu.Item>
      <ExportImageItem {...image} />
    </>
  );
};
