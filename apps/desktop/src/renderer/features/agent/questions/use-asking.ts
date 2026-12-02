import type { AgentQuestion, Approval } from "@starlight/client";
import type { EditorHandle } from "@starlight/markdown/editor";
import { createStore, useStore } from "@starlight/store";
import { useMutation } from "@tanstack/react-query";
import { type RefObject, useRef, useState } from "react";
import { defineFamily } from "#renderer/lib/define-family.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { chatDraft } from "#renderer/features/agent/chat-drafts.ts";
import { type Answer, chosenAnswersOf, isAnswered, NO_ANSWER, pick } from "./answers.ts";

interface Progress {
  readonly index: number;
  readonly answers: ReadonlyArray<Answer>;
  /** Null until the user opens or closes the questions themselves. */
  readonly open: boolean | null;
}

const progressOf = defineFamily(() => createStore<Progress>({ index: 0, answers: [], open: null }));

const NO_PROGRESS = createStore<Progress>({ index: 0, answers: [], open: false });

export interface Asking {
  readonly questions: ReadonlyArray<AgentQuestion>;
  readonly index: number;
  readonly answer: Answer;
  readonly open: boolean;
  readonly sending: boolean;
  readonly headingRef: RefObject<HTMLHeadingElement | null>;
  readonly optionsRef: RefObject<Array<HTMLButtonElement | null>>;
  readonly answerRef: RefObject<EditorHandle | null>;
  readonly setOpen: (open: boolean) => void;
  readonly choose: (option: number) => void;
  readonly write: (own: string) => void;
  readonly next: () => void;
  readonly back: () => void;
}

const questionsIn = (approvals: ReadonlyArray<Approval>) => {
  const [first] = approvals;
  const onlyQuestions = approvals.every(({ action }) => action._tag === "Questions");
  return onlyQuestions && first?.action._tag === "Questions" ? { id: first.id, ...first.action } : undefined;
};

/** The agent's questions, once no approval is waiting before them. */
export const useAsking = (chatId: string, approvals: ReadonlyArray<Approval>): Asking | undefined => {
  const { mutations } = useStarlight();
  const failure = { meta: { failure: "Couldn’t send your answers" } };
  const answering = useMutation({ ...mutations.answerQuestions(chatId), ...failure });
  const skipping = useMutation({ ...mutations.answerApproval(chatId), ...failure });
  const asked = questionsIn(approvals);
  const store = asked ? progressOf(asked.id) : NO_PROGRESS;
  const progress = useStore(store);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const optionsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const answerRef = useRef<EditorHandle>(null);
  const [arrival, setArrival] = useState<{ readonly id: string; readonly open: boolean }>();
  if (!asked) return undefined;
  const openOnArrival = arrival?.id === asked.id ? arrival.open : chatDraft(chatId).text.get().trim() === "";
  if (arrival?.id !== asked.id) setArrival({ id: asked.id, open: openOnArrival });

  const { id, questions } = asked;
  const { index, answers } = progress;
  const question = questions[index];
  const answer = answers[index] ?? NO_ANSWER;
  const update = (change: Partial<Progress>) => store.set({ ...store.get(), ...change });
  const answerWith = (next: Answer) =>
    questions.map((_, at) => (at === index ? next : (answers[at] ?? NO_ANSWER)));

  const finish = (all: ReadonlyArray<Answer>) => {
    if (!all.some(isAnswered)) return skipping.mutate({ id, answer: "deny" });
    answering.mutate({ id, answers: chosenAnswersOf(questions, all) });
  };

  const moveOn = (all: ReadonlyArray<Answer>) => {
    const last = index === questions.length - 1;
    update({ index: last ? index : index + 1, answers: all });
    if (last) finish(all);
  };

  return {
    questions,
    index,
    answer,
    open: progress.open ?? openOnArrival,
    sending: answering.isPending || skipping.isPending,
    headingRef,
    optionsRef,
    answerRef,
    setOpen: (open) => update({ open }),
    choose: (option) => {
      if (!question) return;
      const chosen = pick(question, answer, option);
      if (question.multiSelect) update({ answers: answerWith(chosen) });
      else moveOn(answerWith(chosen));
    },
    write: (own) => update({ answers: answerWith({ ...answer, own }) }),
    next: () => moveOn(answerWith(answer)),
    back: () => update({ index: Math.max(0, index - 1) }),
  };
};
