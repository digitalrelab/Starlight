import type { MessagePart } from "@starlight/client";
import { cn } from "@starlight/ui";
import { useQuery } from "@tanstack/react-query";
import { StepLine, StepToggle } from "#renderer/features/agent/step-line.tsx";
import { well } from "#renderer/features/agent/well.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { processLook } from "./process-look.ts";
import { Terminal } from "./terminal.tsx";

export type ProcessEndedPart = Extract<MessagePart, { readonly _tag: "ProcessEnded" }>;

const textOf = ({ kind, ending, ...part }: ProcessEndedPart) => {
  const name = reveal(part.name);
  switch (ending._tag) {
    case "Stopped":
      return `You stopped ${name}`;
    case "Finished":
      return `${name} ${kind === "server" ? "stopped" : "finished"}`;
    case "Failed":
      return `${name} ${kind === "server" ? "crashed" : "failed"}`;
    case "Interrupted":
      return `${name} stopped when Starlight closed`;
  }
};

interface Props {
  readonly chatId: string;
  readonly part: ProcessEndedPart;
}

export const ProcessEnded = ({ chatId, part }: Props) => {
  const { id, kind, ending } = part;
  const { queries } = useStarlight();
  const { data: output } = useQuery({
    ...queries.processOutput(chatId, id),
    enabled: ending._tag !== "Interrupted",
  });
  const failure = ending._tag === "Failed" ? ending.message : null;
  const line = (
    <StepLine look={processLook(kind, failure !== null)}>
      <span className="truncate">{textOf(part)}</span>
    </StepLine>
  );
  return output ? (
    <StepToggle id={`process-${id}`} line={line} showsArrowWhenOpen>
      <div className={cn(well, "mt-2 ml-step-indent flex max-h-80 flex-col")}>
        <Terminal
          command={output.command}
          directory={output.directory}
          output={output.text}
          failure={failure}
        />
      </div>
    </StepToggle>
  ) : (
    line
  );
};
