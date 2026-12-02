import type { HookCallback, HookCallbackMatcher } from "@anthropic-ai/claude-agent-sdk";
import { AgentQuestion } from "@starlight/contracts";
import { type AgentToolkit, answerTextsOf } from "@starlight/core";
import { Array as Arr, Effect, Option, Schema } from "effect";
import { startedBy } from "#adapters/agent.ts";
import { decide, refuse } from "./hook-decisions.ts";

export const ASK_USER = "AskUserQuestion";

const UNREADABLE = "Starlight couldn't read these questions.";

const decodeQuestions = Schema.decodeUnknownOption(
  Schema.Struct({
    questions: Schema.Array(
      Schema.Struct({
        ...AgentQuestion.fields,
        multiSelect: Schema.optionalKey(Schema.Boolean),
      }),
    ),
  }),
);

/** Shows Claude's questions in Starlight and answers them for Claude. */
export const questionHook = (toolkit: () => AgentToolkit): HookCallbackMatcher => {
  const answer: HookCallback = async (event, _toolUseId, { signal }) => {
    if (event.hook_event_name !== "PreToolUse") return {};
    const { tool_input: input, tool_use_id: id, agent_id: agentId } = event;
    const decoded = decodeQuestions(input);
    if (Option.isNone(decoded)) return refuse(UNREADABLE);
    const questions = decoded.value.questions.map((each) => ({
      ...each,
      multiSelect: each.multiSelect ?? false,
    }));
    const reply = await Effect.runPromise(toolkit().ask(questions, { id, ...startedBy(agentId) }), {
      signal,
    });
    if (reply._tag === "Declined") return refuse(reply.reason);
    const answers = Arr.zipWith(questions, answerTextsOf(reply.answers), ({ question }, chosen) => [
      question,
      chosen.join(", "),
    ]);
    return {
      hookSpecificOutput: {
        ...decide("allow").hookSpecificOutput,
        updatedInput: { ...(input as object), answers: Object.fromEntries(answers) },
      },
    };
  };
  return { matcher: ASK_USER, hooks: [answer], onFailure: "block" };
};
