import { cn, ScrollArea, type ScrollAreaProps, Tooltip } from "@starlight/ui";
import { useLayoutEffect, useRef } from "react";
import { reveal, revealLines } from "#renderer/lib/hidden-characters.ts";

const AT_END_WITHIN_PX = 24;

interface Props extends Pick<ScrollAreaProps, "contentClassName"> {
  readonly command: string;
  readonly directory: string;
  readonly output: string;
  readonly failure: string | null;
}

export const Terminal = ({
  command,
  directory,
  output,
  failure,
  contentClassName = "px-3 py-2.5",
}: Props) => {
  const viewport = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const shownDirectory = reveal(directory);

  useLayoutEffect(() => {
    const element = viewport.current;
    if (element && atEnd.current) element.scrollTop = element.scrollHeight;
  });

  return (
    <ScrollArea
      ref={viewport}
      viewportClassName="overscroll-auto"
      contentClassName={cn(
        "font-mono text-sm wrap-anywhere whitespace-pre-wrap text-subtle select-text",
        contentClassName,
      )}
      onScroll={({ currentTarget: { scrollHeight, clientHeight, scrollTop } }) => {
        atEnd.current = scrollHeight - clientHeight - scrollTop <= AT_END_WITHIN_PX;
      }}
    >
      <Tooltip label={shownDirectory}>
        <p aria-description={shownDirectory} className="text-default">
          <span aria-hidden className="text-subtle select-none">
            ${" "}
          </span>
          {revealLines(command)}
        </p>
      </Tooltip>
      <p>{output.trimEnd()}</p>
      {failure === null ? null : <p className="text-danger">{failure}</p>}
    </ScrollArea>
  );
};
