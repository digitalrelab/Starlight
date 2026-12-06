import type { HookCallbackMatcher, Query, SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { Schema } from "effect";
import { delegationInstructions, MAX_SUBAGENTS } from "#adapters/delegation.ts";

export const SUBAGENT_TASK = "local_agent";

const TYPES = ["Explore", "general-purpose"] as const;

const NESTED = "Subagents can't start other subagents. Do this work yourself.";

const RULES = [
  {
    allows: Schema.is(
      Schema.Struct({
        isolation: Schema.optionalKey(Schema.Never),
        run_in_background: Schema.optionalKey(Schema.Literal(false)),
      }),
    ),
    refusal:
      "Subagents must share this folder and finish before you continue. Leave out isolation and run_in_background.",
  },
  {
    allows: Schema.is(Schema.Struct({ subagent_type: Schema.Literals(TYPES) })),
    refusal: `Set subagent_type to one of these: ${TYPES.join(", ")}.`,
  },
  {
    allows: Schema.is(
      Schema.Struct({
        model: Schema.optionalKey(Schema.Never),
        effort: Schema.optionalKey(Schema.Never),
      }),
    ),
    refusal: "You can't choose a subagent's model or effort. Leave out model and effort.",
  },
];

export const SUBAGENT_LIMITS = {
  CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS: String(MAX_SUBAGENTS),
  CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH: "1",
};

export const SUBAGENT_INSTRUCTIONS = delegationInstructions(
  `Use ${TYPES.join(" or ")}. They can't see this chat, so tell each one everything it needs. The user sees each description as its title, so make it short and clear.`,
);

export const briefingHook = (instructions: ReadonlyArray<string>): HookCallbackMatcher => ({
  hooks: [
    async () => ({
      hookSpecificOutput: { hookEventName: "SubagentStart", additionalContext: instructions.join("\n\n") },
    }),
  ],
});

export const refusalOf = (input: unknown, requesterId: string | undefined) =>
  requesterId === undefined ? RULES.find(({ allows }) => !allows(input))?.refusal : NESTED;

export const makeForegroundSubagents = () => {
  const running = new Map<string, string>();
  return {
    track: (message: SDKMessage) => {
      if (message.type !== "system") return;
      if (message.subtype === "task_started") {
        const { task_type, task_id, tool_use_id, is_backgrounded } = message;
        if (task_type === SUBAGENT_TASK && tool_use_id !== undefined && !is_backgrounded)
          running.set(task_id, tool_use_id);
      } else if (
        message.subtype === "task_notification" ||
        (message.subtype === "task_updated" && message.patch.is_backgrounded)
      ) {
        running.delete(message.task_id);
      }
    },
    moveToBackground: (query: Query) =>
      Promise.all([...running.values()].map((toolUseId) => query.backgroundTasks(toolUseId))),
  };
};
