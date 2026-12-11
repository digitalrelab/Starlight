import { CopyIcon } from "@starlight/icons";
import { Menu } from "@starlight/ui";
import { useMutation } from "@tanstack/react-query";
import { ExportImageItem } from "#renderer/features/export/export-actions.tsx";
import type { ChatImage } from "#renderer/features/export/export-formats.ts";
import { openedLink } from "#renderer/features/navigation/opened-item.ts";
import { OpenMenuItems } from "#renderer/features/navigation/open-menu-items.tsx";
import { useOpenedItem } from "#renderer/features/navigation/use-opened.ts";
import { copied } from "#renderer/lib/clipboard.ts";
import { useStarlight } from "#renderer/lib/context.ts";

export const ChatImageItems = ({ image }: { readonly image: ChatImage }) => {
  const { mutations } = useStarlight();
  const { mutate: copy } = useMutation({
    ...mutations.copyChatImage(),
    ...copied("Couldn’t copy the image"),
  });
  const opened = useOpenedItem();
  const isOpen = opened?._tag === "Image" && opened.image === image.file;
  return (
    <OpenMenuItems open={isOpen ? undefined : openedLink({ _tag: "Image", image: image.file })}>
      <Menu.Item icon={CopyIcon} onClick={() => copy(image)}>
        Copy Image
      </Menu.Item>
      <ExportImageItem {...image} />
    </OpenMenuItems>
  );
};
