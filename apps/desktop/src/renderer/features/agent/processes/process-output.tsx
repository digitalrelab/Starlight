import type { AgentProcess } from "@starlight/client";
import { ScrollArea } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { useLayoutEffect, useRef } from "react";
import { CommandBlock } from "#renderer/features/agent/approvals/command-block.tsx";
import { useStarlight } from "#renderer/lib/context.ts";
import { revealLines } from "#renderer/lib/hidden-characters.ts";

const AT_END_WITHIN_PX = 24;

interface Props {
  readonly chatId: string;
  readonly process: AgentProcess;
}

export const ProcessOutput = ({ chatId, process: { id, command, directory } }: Props) => {
  const { queries } = useStarlight();
  const { data: output, isError } = useQuery(queries.processOutput(chatId, id));
  const viewport = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);

  useLayoutEffect(() => {
    const element = viewport.current;
    if (element && atEnd.current) element.scrollTop = element.scrollHeight;
  });

  return (
    <>
      <ScrollArea className="max-h-32 shrink-0" contentClassName="select-text">
        <CommandBlock directory={directory}>{revealLines(command)}</CommandBlock>
      </ScrollArea>
      {output ? (
        <ScrollArea
          ref={viewport}
          onScroll={({ currentTarget: { scrollHeight, clientHeight, scrollTop } }) => {
            atEnd.current = scrollHeight - clientHeight - scrollTop <= AT_END_WITHIN_PX;
          }}
        >
          <pre className="font-mono text-sm wrap-anywhere whitespace-pre-wrap select-text">{output}</pre>
        </ScrollArea>
      ) : (
        <p className="text-subtle">
          {isError ? "Couldn’t load the output" : output === "" ? "No output yet" : "Loading…"}
        </p>
      )}
    </>
  );
};
