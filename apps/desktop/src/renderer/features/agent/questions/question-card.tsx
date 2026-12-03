import type { AgentQuestion } from "@starlight/client";
import { CheckIcon, ChevronDownIcon, ChevronLeftIcon, Icon } from "@starlight/icons";
import { Badge, Button, cn, IconButton, Kbd, ScrollArea } from "@starlight/ui";
import { useEffect, useRef } from "react";
import { formatNumber } from "#renderer/lib/format.ts";
import { optionLabelOf } from "./answers.ts";
import { useQuestionKeys } from "./question-keys.ts";
import { type Asking, useCurrentQuestion, useQuestionIndex } from "./use-asking.ts";

interface OptionProps {
  readonly question: AgentQuestion;
  readonly at: number;
  readonly picked: boolean;
  readonly asking: Asking;
}

const Option = ({ question: { options, multiSelect }, at, picked, asking }: OptionProps) => {
  const { optionsRef, choose } = asking;
  const option = options[at];
  if (!option) return null;
  const { text, recommended } = optionLabelOf(option.label);
  return (
    <button
      type="button"
      ref={(element) => {
        optionsRef.current[at] = element;
      }}
      aria-pressed={picked}
      className="flex w-full items-start gap-2.5 rounded-md p-2 text-left focus-ring highlighted:bg-neutral-subtle-hovered focus-visible:bg-neutral-subtle-hovered aria-pressed:bg-neutral"
      onClick={() => choose(at)}
    >
      <Kbd shortcut={[String(at + 1)]} className="mt-0.5" />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">
          {text}
          {recommended ? (
            <Badge className="ml-1.5 rounded-full bg-brand-subtlest px-2 font-medium text-brand">
              Recommended
            </Badge>
          ) : null}
        </span>
        {option.description ? (
          <span className="mt-0.5 block max-w-[65ch] text-subtle">{option.description}</span>
        ) : null}
      </span>
      <span
        className={cn(
          "mt-0.5 grid size-4 shrink-0 place-items-center",
          multiSelect && "rounded-sm border border-input bg-surface-control",
        )}
      >
        {picked ? <Icon icon={CheckIcon} size={12} /> : null}
      </span>
    </button>
  );
};

export const QuestionCard = ({ asking }: { readonly asking: Asking }) => {
  const { questions, headingRef, sending, back, setOpen } = asking;
  const { index, answer, question } = useCurrentQuestion(asking);
  const card = useRef<HTMLElement>(null);
  useQuestionKeys(asking, card);

  useEffect(() => {
    const active = document.activeElement;
    if (active === document.body || card.current?.contains(active)) {
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [headingRef]);

  if (!question) return null;
  return (
    <section
      ref={card}
      aria-label="The agent’s question"
      inert={sending}
      className="flex min-h-0 flex-col gap-1.5 px-2.5 pt-3 pb-1.5"
    >
      <header className="flex shrink-0 items-start gap-1 pl-2">
        <h2 ref={headingRef} tabIndex={-1} className="min-w-0 flex-1 chat-text outline-none">
          {question.question}
        </h2>
        <div className="flex h-chat-line shrink-0 items-center gap-1">
          {questions.length > 1 ? (
            <>
              {index > 0 ? (
                <IconButton icon={ChevronLeftIcon} label="Previous question" onClick={back} />
              ) : null}
              <span className="text-subtle tabular-nums">
                {formatNumber(index + 1)} of {formatNumber(questions.length)}
              </span>
            </>
          ) : null}
          <IconButton
            icon={ChevronDownIcon}
            label="Answer later"
            shortcut={["Escape"]}
            onClick={() => setOpen(false)}
          />
        </div>
      </header>
      {question.multiSelect ? <p className="px-2 text-subtle">Choose any that apply</p> : null}
      <ScrollArea className="-mx-1" contentClassName="flex flex-col gap-1 p-1">
        {question.options.map((option, at) => (
          <Option key={at} question={question} at={at} picked={answer.picked.includes(at)} asking={asking} />
        ))}
      </ScrollArea>
    </section>
  );
};

export const QuestionNotice = ({ asking }: { readonly asking: Asking }) => {
  const left = asking.questions.length - useQuestionIndex(asking);
  const title = left > 1 ? `The agent has ${formatNumber(left)} questions` : "The agent has a question";
  return (
    <section aria-label={title} className="flex items-center gap-2 py-2 pr-2 pl-4">
      <h2 className="min-w-0 flex-1 truncate">{title}</h2>
      <Button intent="secondary" onClick={() => asking.setOpen(true)}>
        Answer
      </Button>
    </section>
  );
};
