import type { AgentAction, ChatResult } from "@starlight/contracts";
import { RUN_WITH_SECRETS } from "./agent-tools/secret-tools.ts";
import type { AgentTurnEvent } from "./ports.ts";

export interface RecordedCommand {
  readonly command: string;
  readonly output: string | null;
  readonly failed: boolean;
  readonly started: number;
  readonly finished: number;
}

interface Running {
  readonly action: AgentAction | typeof RUN_WITH_SECRETS;
  readonly started: number;
}

export const makeTurnRecord = () => {
  const running = new Map<string, Running>();
  const results = new Map<string, ChatResult>();
  const commands: Array<RecordedCommand> = [];
  let moment = 0;
  let changed = 0;
  return {
    observe: (event: AgentTurnEvent) => {
      moment += 1;
      if (event._tag === "ActionStarted") running.set(event.id, { action: event.action, started: moment });
      if (event._tag === "ToolStarted" && event.name === RUN_WITH_SECRETS) {
        running.set(event.id, { action: RUN_WITH_SECRETS, started: moment });
      }
      if (event._tag !== "ToolFinished") return;
      const { action, started } = running.get(event.id) ?? {};
      running.delete(event.id);
      if (action === undefined || started === undefined) return;
      if (action === RUN_WITH_SECRETS || action._tag === "Edit") {
        changed = moment;
      } else if (action._tag === "Command") {
        const { output, failed } = event;
        commands.push({ command: action.command.trim(), output, failed, started, finished: moment });
      }
    },
    commandsSinceChange: () => commands.filter(({ started }) => started > changed),
    share: (stepId: string, result: ChatResult) => void results.set(stepId, result),
    resultOf: (stepId: string) => results.get(stepId),
  };
};

export type TurnRecord = ReturnType<typeof makeTurnRecord>;
