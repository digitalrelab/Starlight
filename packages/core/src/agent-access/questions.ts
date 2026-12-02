import type { AgentQuestion, ChatId, DraftChange, QuestionAnswers, StartedStep } from "@starlight/contracts";
import { Effect, Option } from "effect";
import type { QuestionsReply } from "#ports.ts";
import type { Approvals } from "./approvals.ts";

const FROM_SUBAGENT =
  "Only the main agent can ask the user questions. If you need a decision, finish with a report that says what you need.";

const NO_QUESTIONS = "Ask at least one question.";

const SKIPPED_QUESTION = "The user skipped this question. Use your best judgment, and say what you chose.";

/** Each question's answers, with skipped questions saying so. */
export const answersForAgent = (answers: QuestionAnswers) =>
  answers.map((chosen) => (chosen.length === 0 ? [SKIPPED_QUESTION] : chosen));

const declined = (reason: string): QuestionsReply => ({ _tag: "Declined", reason });

export const askQuestions =
  (approvals: Approvals["Service"], chatId: ChatId, change: (change: DraftChange) => Effect.Effect<void>) =>
  (questions: ReadonlyArray<AgentQuestion>, step: StartedStep): Effect.Effect<QuestionsReply> => {
    if (step.startedBy !== undefined) return Effect.succeed(declined(FROM_SUBAGENT));
    if (questions.length === 0) return Effect.succeed(declined(NO_QUESTIONS));
    const { id } = step;
    return Effect.gen(function* (): Effect.fn.Return<QuestionsReply> {
      yield* change({ _tag: "QuestionsAsked", id, questions });
      const answers = yield* approvals.requestAnswers(chatId, { _tag: "Questions", questions }, step);
      yield* change(
        Option.isSome(answers)
          ? { _tag: "QuestionsEnded", id, status: "answered", answers: answers.value }
          : { _tag: "QuestionsEnded", id, status: "skipped" },
      );
      return { _tag: "Answered", answers: Option.getOrElse(answers, () => questions.map(() => [])) };
    }).pipe(Effect.onInterrupt(() => change({ _tag: "QuestionsEnded", id, status: "stopped" })));
  };
