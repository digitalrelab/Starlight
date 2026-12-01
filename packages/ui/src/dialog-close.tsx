import { Dialog } from "@base-ui/react";
import { XIcon } from "@starlight/icons";
import { IconButton } from "./icon-button.tsx";

export const DialogClose = () => (
  <Dialog.Close render={<IconButton label="Close" icon={XIcon} shortcut={["Escape"]} />} />
);
