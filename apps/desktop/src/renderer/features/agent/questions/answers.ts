import type { AgentQuestion, QuestionAnswers } from "@starlight/client";

export interface Answer {
  readonly picked: ReadonlyArray<number>;
  readonly own: string;
}

export const NO_ANSWER: Answer = { picked: [], own: "" };

const RECOMMENDED = /\s*\(recommended\)$/i;

/** Agents mark the option they suggest by ending its label with "(Recommended)". */
export const optionLabelOf = (label: string) => ({
  text: label.replace(RECOMMENDED, ""),
  recommended: RECOMMENDED.test(label),
});

export const isAnswered = ({ picked, own }: Answer) => picked.length > 0 || own.trim() !== "";

export const pick = ({ multiSelect }: AgentQuestion, { picked, own }: Answer, option: number): Answer => {
  if (!multiSelect) return { picked: [option], own: "" };
  const next = picked.includes(option) ? picked.filter((each) => each !== option) : [...picked, option];
  return { picked: next.toSorted((a, b) => a - b), own };
};

export const chosenAnswersOf = (
  questions: ReadonlyArray<AgentQuestion>,
  answers: ReadonlyArray<Answer>,
): QuestionAnswers =>
  questions.map(({ options, multiSelect }, index) => {
    const { picked, own } = answers[index] ?? NO_ANSWER;
    const labels = picked.flatMap((option) => options[option]?.label ?? []);
    const typed = own.trim();
    if (multiSelect) return typed === "" ? labels : [...labels, typed];
    return typed === "" ? labels.slice(0, 1) : [typed];
  });
