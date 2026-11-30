import { ScrollArea } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useLayoutEffect, useRef } from "react";
import { CommandBlock } from "#renderer/features/agent/approvals/command-block.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { revealLines } from "#renderer/lib/hidden-characters.ts";

const AT_END_WITHIN_PX = 24;

interface Props {
  readonly chatId: string;
  readonly id: string;
}

export const ProcessOutput = ({ chatId, id }: Props) => {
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
  return (
    <>
      <ScrollArea className="max-h-32 shrink-0" contentClassName="select-text">
        <CommandBlock directory={output.directory}>{revealLines(output.command)}</CommandBlock>
      </ScrollArea>
      {output.text === "" ? (
        <p className="text-subtle">No output</p>
      ) : (
        <ScrollArea
          ref={viewport}
          onScroll={({ currentTarget: { scrollHeight, clientHeight, scrollTop } }) => {
            atEnd.current = scrollHeight - clientHeight - scrollTop <= AT_END_WITHIN_PX;
          }}
        >
          <pre className="font-mono text-sm wrap-anywhere whitespace-pre-wrap select-text">{output.text}</pre>
        </ScrollArea>
      )}
    </>
  );
};
