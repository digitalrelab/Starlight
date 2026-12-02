import type { AgentQuestion, Approval } from "@starlight/client";
import type { EditorHandle } from "@starlight/markdown/editor";
import { createStore, type Store, useStore } from "@starlight/store";
import { useMutation } from "@tanstack/react-query";
import { type RefObject, useRef, useState } from "react";
import { chatDraft } from "#renderer/features/agent/chat-drafts.ts";
import { useStarlight } from "#renderer/lib/context.ts";
import { defineFamily } from "#renderer/lib/define-family.ts";
import { type Answer, chosenAnswersOf, isAnswered, NO_ANSWER, pick } from "./answers.ts";

interface Progress {
  readonly index: number;
  readonly answers: ReadonlyArray<Answer>;
  /** Null until the user opens or closes the questions themselves. */
  readonly open: boolean | null;
}

const START: Progress = { index: 0, answers: [], open: null };

const progressOf = defineFamily(() => createStore(START));

const NO_PROGRESS = createStore(START);

export interface Asking {
  readonly questions: ReadonlyArray<AgentQuestion>;
  readonly progress: Store<Progress>;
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

/** The question being answered and its answer so far. */
export const useCurrentQuestion = ({ questions, progress }: Asking) => {
  const index = useStore(progress, (current) => current.index);
  const answer = useStore(progress, (current) => current.answers[index] ?? NO_ANSWER);
  return { index, answer, question: questions[index] };
};

/** The progress of whichever questions are asked, read in components that always render. */
export const useQuestionIndex = (asking: Asking | undefined) =>
  useStore(asking?.progress ?? NO_PROGRESS, (current) => current.index);

/** The agent's questions, once no approval is waiting before them. */
export const useAsking = (chatId: string, approvals: ReadonlyArray<Approval>): Asking | undefined => {
  const { mutations } = useStarlight();
  const failure = { meta: { failure: "Couldn’t send your answers" } };
  const answering = useMutation({ ...mutations.answerQuestions(chatId), ...failure });
  const skipping = useMutation({ ...mutations.answerApproval(chatId), ...failure });
  const asked = questionsIn(approvals);
  const progress = asked ? progressOf(asked.id) : NO_PROGRESS;
  const chosenOpen = useStore(progress, (current) => current.open);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const optionsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const answerRef = useRef<EditorHandle>(null);
  const [arrival, setArrival] = useState<{ readonly id: string; readonly open: boolean }>();
  if (!asked) return undefined;
  const openOnArrival = arrival?.id === asked.id ? arrival.open : chatDraft(chatId).text.get().trim() === "";
  if (arrival?.id !== asked.id) setArrival({ id: asked.id, open: openOnArrival });

  const { id, questions } = asked;
  const update = (change: Partial<Progress>) => progress.set({ ...progress.get(), ...change });
  const current = () => {
    const { index, answers } = progress.get();
    const answer = answers[index] ?? NO_ANSWER;
    const withAnswer = (next: Answer) =>
      questions.map((_, at) => (at === index ? next : (answers[at] ?? NO_ANSWER)));
    return { index, answer, question: questions[index], withAnswer };
  };

  const moveOn = (all: ReadonlyArray<Answer>) => {
    const { index } = progress.get();
    const last = index === questions.length - 1;
    update({ index: last ? index : index + 1, answers: all });
    if (!last) return;
    if (all.some(isAnswered)) answering.mutate({ id, answers: chosenAnswersOf(questions, all) });
    else skipping.mutate({ id, answer: "deny" });
  };

  return {
    questions,
    progress,
    open: chosenOpen ?? openOnArrival,
    sending: answering.isPending || skipping.isPending,
    headingRef,
    optionsRef,
    answerRef,
    setOpen: (open) => update({ open }),
    choose: (option) => {
      const { question, answer, withAnswer } = current();
      if (!question) return;
      const chosen = withAnswer(pick(question, answer, option));
      if (question.multiSelect) update({ answers: chosen });
      else moveOn(chosen);
    },
    write: (own) => {
      const { answer, withAnswer } = current();
      update({ answers: withAnswer({ ...answer, own }) });
    },
    next: () => {
      const { answer, withAnswer } = current();
      moveOn(withAnswer(answer));
    },
    back: () => update({ index: Math.max(0, progress.get().index - 1) }),
  };
};
