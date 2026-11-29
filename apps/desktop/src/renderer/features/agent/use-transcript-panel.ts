import { createContext, use, useState } from "react";

export const TranscriptToggle = createContext(() => {});

const openPanels = new Set<string>();

export const useTranscriptPanel = (id: string) => {
  const onToggle = use(TranscriptToggle);
  const [open, setOpen] = useState(() => openPanels.has(id));
  return {
    open,
    onOpenChange: (opened: boolean) => {
      onToggle();
      if (opened) openPanels.add(id);
      else openPanels.delete(id);
      setOpen(opened);
    },
  };
};
