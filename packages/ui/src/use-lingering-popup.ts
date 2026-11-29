import { useState } from "react";

export const useLingeringPopup = (wanted: boolean) => {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  if (open && !wanted) setOpen(false);
  else if (open && !mounted) setMounted(true);
  return {
    shown: wanted || mounted,
    popup: { open, onOpenChange: setOpen, onOpenChangeComplete: setMounted },
  };
};

export type LingeringPopup = ReturnType<typeof useLingeringPopup>["popup"];
