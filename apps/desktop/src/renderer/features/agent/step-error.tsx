import { ScrollArea } from "@starlight/ui";
import { revealLines } from "#renderer/lib/hidden-characters.ts";

const scrollToEnd = (viewport: HTMLDivElement | null) => {
  if (viewport) viewport.scrollTop = viewport.scrollHeight;
};

export const StepError = ({ error }: { readonly error: string }) => (
  <ScrollArea
    ref={scrollToEnd}
    className="max-h-60 border-default not-first:border-t"
    viewportClassName="overscroll-auto"
    contentClassName="px-3 py-2.5 font-mono text-sm wrap-anywhere whitespace-pre-wrap select-text"
  >
    {revealLines(error)}
  </ScrollArea>
);
