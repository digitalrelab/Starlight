import { Dialog } from "@base-ui/react";
import { ChevronLeftIcon, Icon } from "@starlight/icons";
import { dialogRow } from "./dialog.ts";

export const DialogCancel = () => (
  <Dialog.Close className={dialogRow}>
    <Icon icon={ChevronLeftIcon} className="text-subtle" />
    Cancel
  </Dialog.Close>
);
