import { Effect } from "effect";
import { type AgentToolkit, answerTextsOf } from "@starlight/core";
import type { Answerer } from "./app-server.ts";
import type { Subagents } from "./subagents.ts";

const NO_SECRETS =
  "Starlight doesn't ask for secrets in questions. Run commands that need one with run_with_secrets.";

/** Shows Codex's questions in Starlight and answers them for Codex. */
export const answerQuestions =
  (stepOf: Subagents["stepOf"], { ask }: AgentToolkit): Answerer =>
  ({ method, params }, signal) => {
    if (method !== "item/tool/requestUserInput") return undefined;
    const step = stepOf(params.threadId, params.itemId);
    if (!step) return undefined;
    const ids = params.questions.map(({ id }) => id);
    const answer = (texts: ReadonlyArray<ReadonlyArray<string>>) => ({
      answers: Object.fromEntries(ids.map((id, index) => [id, { answers: texts[index] ?? [] }])),
    });
    if (params.questions.some(({ isSecret }) => isSecret)) {
      return Promise.resolve(answer(ids.map(() => [NO_SECRETS])));
    }
    const questions = params.questions.map(({ question, header, options }) => ({
      question,
      header,
      options: options ?? [],
      multiSelect: false,
    }));
    return Effect.runPromise(ask(questions, step), { signal }).then((reply) =>
      answer(reply._tag === "Answered" ? answerTextsOf(reply.answers) : ids.map(() => [reply.reason])),
    );
  };
