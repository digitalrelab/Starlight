import type { ChatResult } from "@starlight/contracts";
import type { AgentTurnEvent } from "./ports.ts";

export interface RecordedCommand {
  readonly command: string;
  readonly output: string;
  readonly failed: boolean;
}

export const makeTurnRecord = () => {
  const running = new Map<string, string>();
  const results = new Map<string, ChatResult>();
  let commands: ReadonlyArray<RecordedCommand> = [];
  return {
    observe: (event: AgentTurnEvent) => {
      if (event._tag === "ActionStarted" && event.action._tag === "Command") {
        running.set(event.id, event.action.command.trim());
      }
      if (event._tag !== "ToolFinished") return;
      const command = running.get(event.id);
      if (command !== undefined) {
        commands = [...commands, { command, output: event.output ?? "", failed: event.failed }];
      }
      if (event.edits.length > 0) commands = [];
    },
    commandsSinceEdit: () => commands,
    share: (stepId: string, result: ChatResult) => void results.set(stepId, result),
    resultOf: (stepId: string) => results.get(stepId),
  };
};

export type TurnRecord = ReturnType<typeof makeTurnRecord>;
