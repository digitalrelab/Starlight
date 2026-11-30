import type { ChatResult } from "@starlight/contracts";
import type { AgentTurnEvent } from "./ports.ts";

export interface RecordedCommand {
  readonly command: string;
  readonly output: string | null;
  readonly failed: boolean;
  readonly started: number;
  readonly finished: number;
}

export const makeTurnRecord = () => {
  const editing = new Set<string>();
  const running = new Map<string, Pick<RecordedCommand, "command" | "started">>();
  const commands: Array<RecordedCommand> = [];
  const results = new Map<string, ChatResult>();
  let moment = 0;
  let changed = 0;

  const noteChange = () => {
    moment += 1;
    changed = moment;
    commands.length = 0;
  };

  return {
    noteChange,
    observe: (event: AgentTurnEvent) => {
      moment += 1;
      if (event._tag === "ActionStarted") {
        const { id, action } = event;
        if (action._tag === "Command") running.set(id, { command: action.command.trim(), started: moment });
        if (action._tag === "Edit") {
          editing.add(id);
          noteChange();
        }
      }
      if (event._tag !== "ToolFinished") return;
      const { id, output, failed } = event;
      if (editing.delete(id)) noteChange();
      const command = running.get(id);
      if (command) commands.push({ ...command, output, failed, finished: moment });
      running.delete(id);
    },
    commandsSinceChange: () => commands.filter(({ started }) => started > changed),
    commandsFinishedAfter: (time: number) => commands.filter(({ finished }) => finished > time),
    share: (stepId: string, result: ChatResult) => void results.set(stepId, result),
    resultOf: (stepId: string) => results.get(stepId),
  };
};

export type TurnRecord = ReturnType<typeof makeTurnRecord>;
