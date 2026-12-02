import { type AgentToolkit, answersForAgent } from "@starlight/core";
import { Effect } from "effect";
import type { Answerer } from "./app-server.ts";
import type { Subagents } from "./subagents.ts";

/** Shows Codex's questions in Starlight and answers them for Codex. */
export const answerQuestions =
  (stepOf: Subagents["stepOf"], { ask }: AgentToolkit): Answerer =>
  ({ method, params }, signal) => {
    if (method !== "item/tool/requestUserInput") return undefined;
    const step = stepOf(params.threadId, params.itemId);
    if (!step) return undefined;
    const questions = params.questions.map(({ question, header, options }) => ({
      question,
      header,
      options: options ?? [],
      multiSelect: false,
    }));
    return Effect.runPromise(ask(questions, step), { signal }).then((reply) => {
      const texts =
        reply._tag === "Answered" ? answersForAgent(reply.answers) : questions.map(() => [reply.reason]);
      return {
        answers: Object.fromEntries(
          params.questions.map(({ id }, index) => [id, { answers: texts[index] ?? [] }]),
        ),
      };
    });
  };
