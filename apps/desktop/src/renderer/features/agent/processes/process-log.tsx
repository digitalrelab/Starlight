import { ScrollArea } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useLayoutEffect, useRef } from "react";
import { useStarlight } from "#renderer/lib/context.ts";

const AT_END_WITHIN_PX = 24;

interface Props {
  readonly chatId: string;
  readonly id: string;
}

export const ProcessLog = ({ chatId, id }: Props) => {
  const { queries } = useStarlight();
  const { data: output, isError } = useQuery(queries.processOutput(chatId, id));
  const viewport = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);

  useLayoutEffect(() => {
    const element = viewport.current;
    if (element && atEnd.current) element.scrollTop = element.scrollHeight;
  });

  if (isError) return <p className="text-subtle">Couldn’t load the output</p>;
  if (output === undefined) return <p className="text-subtle">Loading…</p>;
  if (output === null) return <p className="text-subtle">No longer available</p>;
  if (output.text === "") return <p className="text-subtle">No output</p>;
  return (
    <ScrollArea
      ref={viewport}
      viewportClassName="overscroll-auto"
      onScroll={({ currentTarget: { scrollHeight, clientHeight, scrollTop } }) => {
        atEnd.current = scrollHeight - clientHeight - scrollTop <= AT_END_WITHIN_PX;
      }}
    >
      <pre className="font-mono text-sm wrap-anywhere whitespace-pre-wrap text-subtle select-text">
        {output.text}
      </pre>
    </ScrollArea>
  );
};
