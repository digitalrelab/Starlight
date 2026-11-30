import { cn } from "@starlight/ui";
import { type ReactNode, useRef, type WheelEvent } from "react";
import { FileDropZone } from "#renderer/lib/file-drop.tsx";
import { useElementWidth } from "#renderer/lib/use-element-width.ts";

const canScroll = (element: Element) =>
  element.scrollHeight > element.clientHeight &&
  ["auto", "scroll"].includes(getComputedStyle(element).overflowY);

const isInScrollable = (element: Element | null, page: Element): boolean =>
  element !== null && element !== page && (canScroll(element) || isInScrollable(element.parentElement, page));

interface Props {
  readonly panel: ReactNode;
  readonly onScroll: (distance: number) => void;
  readonly children: (className: string) => ReactNode;
}

export const ChatLayout = ({ panel, onScroll, children }: Props) => {
  const page = useRef<HTMLDivElement>(null);
  const required = useRef<HTMLDivElement>(null);
  const pageWidth = useElementWidth(page);
  const fits = useElementWidth(required) <= pageWidth;
  const shown = fits && panel !== null;

  const scrollChat = ({ ctrlKey, currentTarget, deltaY, target }: WheelEvent) => {
    if (ctrlKey || !(target instanceof Element) || !currentTarget.contains(target)) return;
    if (!isInScrollable(target, currentTarget)) onScroll(deltaY);
  };

  return (
    <FileDropZone className="flex min-h-0 flex-1 flex-col">
      <div ref={page} className="relative flex min-h-0 flex-1 flex-col overflow-clip" onWheel={scrollChat}>
        <div ref={required} className="invisible absolute w-chat-with-panel" />
        {children(
          cn(
            "transition-[padding] duration-200 ease-out motion-reduce:transition-none",
            shown && "chat-beside-panel",
          ),
        )}
        {shown ? (
          <aside
            aria-label="Chat details"
            className="pointer-events-none absolute inset-y-2 right-2 flex w-chat-panel flex-col *:pointer-events-auto"
          >
            {panel}
          </aside>
        ) : null}
      </div>
    </FileDropZone>
  );
};
