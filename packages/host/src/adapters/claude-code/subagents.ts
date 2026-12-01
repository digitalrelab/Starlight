import type { HookCallbackMatcher } from "@anthropic-ai/claude-agent-sdk";
import { SubagentId } from "@starlight/contracts";
import { Schema } from "effect";

const MAX_CONCURRENT = 4;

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
  CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS: String(MAX_CONCURRENT),
  CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH: "1",
};

export const SUBAGENT_INSTRUCTIONS = `Only use subagents for separate pieces of work that are large enough to be worth it, or when the user asks. They use up the user's plan faster. Use ${TYPES.join(" or ")}, and run ${MAX_CONCURRENT} at most at once. Starlight sets this limit, so never suggest changing it. Don't let subagents change the same files at the same time. They can't see this chat, so tell each one everything it needs. The user sees each description as its title, so make it short and clear. Check their work before you rely on it.`;

export const briefingHook = (instructions: ReadonlyArray<string>): HookCallbackMatcher => {
  const output = {
    hookSpecificOutput: {
      hookEventName: "SubagentStart",
      additionalContext: instructions.join("\n\n"),
    },
  } as const;
  return { hooks: [() => Promise.resolve(output)] };
};

export const startedBy = (id: string | undefined) =>
  id === undefined ? {} : { startedBy: SubagentId.make(id) };

export const refusalOf = (input: unknown, requesterId: string | undefined) =>
  requesterId === undefined ? RULES.find(({ allows }) => !allows(input))?.refusal : NESTED;
