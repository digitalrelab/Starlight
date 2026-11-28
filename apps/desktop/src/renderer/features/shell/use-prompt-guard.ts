import { usePromptOpen } from "@starlight/ui";
import { useLayoutEffect } from "react";
import { Channel } from "#shared/channels.ts";

const HISTORY_BUTTONS = [3, 4];
const BUTTON_EVENTS = ["mousedown", "mouseup"] as const;

const cancelHistoryButton = (event: MouseEvent) => {
  if (HISTORY_BUTTONS.includes(event.button)) event.preventDefault();
};

export const usePromptGuard = () => {
  const open = usePromptOpen();
  useLayoutEffect(() => {
    window.postMessage({ type: Channel.prompt, open }, "*");
    if (!open) return;
    for (const type of BUTTON_EVENTS) window.addEventListener(type, cancelHistoryButton, true);
    return () => {
      for (const type of BUTTON_EVENTS) window.removeEventListener(type, cancelHistoryButton, true);
    };
  }, [open]);
};
