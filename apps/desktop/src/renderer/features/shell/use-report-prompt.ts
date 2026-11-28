import { usePromptOpen } from "@starlight/ui";
import { useLayoutEffect } from "react";
import { Channel } from "#shared/channels.ts";

export const useReportPrompt = () => {
  const open = usePromptOpen();
  useLayoutEffect(() => {
    window.postMessage({ type: Channel.prompt, open }, "*");
  }, [open]);
};
