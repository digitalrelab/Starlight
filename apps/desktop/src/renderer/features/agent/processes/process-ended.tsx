import type { MessagePart } from "@starlight/client";
import { cn } from "@starlight/ui";
import { use } from "react";
import { FAILED } from "#renderer/features/agent/status-looks.ts";
import { StepLine, StepToggle } from "#renderer/features/agent/step-line.tsx";
import { well } from "#renderer/features/agent/well.ts";
import { reveal } from "#renderer/lib/hidden-characters.ts";
import { ChatProcesses } from "./chat-processes.ts";
import { PROCESS_ICONS } from "./process-icons.ts";
import { ProcessLog } from "./process-log.tsx";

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
  const hasOutput = use(ChatProcesses).some((process) => process.id === id);
  const line = (
    <StepLine look={ending._tag === "Failed" ? FAILED : { icon: PROCESS_ICONS[kind] }}>
      <span className="truncate">{textOf(part)}</span>
    </StepLine>
  );
  return hasOutput ? (
    <StepToggle id={`process-${id}`} line={line} showsArrowWhenOpen>
      <div className={cn(well, "mt-2 ml-step-indent flex max-h-80 flex-col px-3 py-2.5")}>
        <ProcessLog chatId={chatId} id={id} />
      </div>
    </StepToggle>
  ) : (
    line
  );
};
