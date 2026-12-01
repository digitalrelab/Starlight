import { PanelRightIcon } from "@hugeicons-pro/core-stroke-rounded";
import { cn, IconButton, Popover, PopoverContent, PopoverTrigger } from "@starlight/ui";
import { type ReactNode, useRef, useState, type WheelEvent } from "react";
import { PageHeader } from "#renderer/features/shell/page-header.tsx";
import { FileDropZone } from "#renderer/lib/file-drop.tsx";
import { useElementWidth } from "#renderer/lib/use-element-width.ts";

const LABEL = "Chat details";

const canScroll = (element: Element) =>
  element.scrollHeight > element.clientHeight &&
  ["auto", "scroll"].includes(getComputedStyle(element).overflowY);

const isInScrollable = (element: Element | null, page: Element): boolean =>
  element !== null && element !== page && (canScroll(element) || isInScrollable(element.parentElement, page));

interface Props {
  readonly panel: ReactNode;
  readonly panelSettled: boolean;
  readonly panelDot: ReactNode;
  readonly onScroll: (distance: number) => void;
  readonly children: (insetClassName: string) => ReactNode;
}

export const ChatLayout = ({ panel, panelSettled, panelDot, onScroll, children }: Props) => {
  const page = useRef<HTMLDivElement>(null);
  const required = useRef<HTMLDivElement>(null);
  const requiredWidth = useElementWidth(required);
  const width = useElementWidth(page);
  const measured = width > 0;
  const fits = requiredWidth <= width;
  const shown = measured && fits && panel !== null;
  const [initiallyShown, setInitiallyShown] = useState<boolean | null>(null);
  const [animates, setAnimates] = useState(false);
  if (measured && initiallyShown === null && panelSettled) setInitiallyShown(shown);
  if (measured && initiallyShown !== null && initiallyShown !== shown && !animates) setAnimates(true);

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
            animates && "transition-[padding] duration-200 ease-out motion-reduce:transition-none",
            shown && "chat-beside-panel",
          ),
        )}
        {shown ? (
          <aside
            aria-label={LABEL}
            className="pointer-events-none absolute inset-y-2 right-2 flex w-chat-panel flex-col *:pointer-events-auto"
          >
            {panel}
          </aside>
        ) : null}
      </div>
      {panel !== null && !fits ? (
        <PageHeader
          actions={
            <Popover>
              <span className="relative flex">
                <PopoverTrigger render={<IconButton icon={PanelRightIcon} label={LABEL} />} />
                {panelDot}
              </span>
              <PopoverContent align="end" aria-label={LABEL} className="w-80">
                {panel}
              </PopoverContent>
            </Popover>
          }
        />
      ) : null}
    </FileDropZone>
  );
};
