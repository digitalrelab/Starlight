import { usePromptOpen } from "@starlight/ui";
import { useLayoutEffect } from "react";
import { Channel } from "#shared/channels.ts";

const HISTORY_BUTTONS = [3, 4];

const cancelHistoryButton = (event: MouseEvent) => {
  if (HISTORY_BUTTONS.includes(event.button)) event.preventDefault();
};

export const usePromptGuard = () => {
  const open = usePromptOpen();
  useLayoutEffect(() => {
    window.postMessage({ type: Channel.prompt, open }, "*");
    if (!open) return;
    window.addEventListener("mouseup", cancelHistoryButton, true);
    return () => window.removeEventListener("mouseup", cancelHistoryButton, true);
  }, [open]);
};
