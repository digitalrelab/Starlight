import { ArrowLeft01Icon } from "@hugeicons-pro/core-stroke-rounded";
import { Dialog } from "@base-ui/react";
import { dialogRow } from "./dialog.ts";
import { Icon } from "./icon.tsx";

export const DialogCancel = () => (
  <Dialog.Close className={dialogRow}>
    <Icon icon={ArrowLeft01Icon} className="text-subtle" />
    Cancel
  </Dialog.Close>
);
