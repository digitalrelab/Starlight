import { Alert02Icon, Cancel01Icon, MinusSignIcon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatResult, ResultCheck } from "@starlight/client";
import { Button, cn, Collapsible, Icon, StatusPill, type StatusTone } from "@starlight/ui";
import { type ReactNode, useId } from "react";
import { ResultNumbers } from "./result-numbers.tsx";
import { ResultPage } from "./result-page.tsx";
import { ResultPicture } from "./result-picture.tsx";
import { ResultScenes } from "./result-scene.tsx";
import { useTranscriptPanel } from "./use-transcript-panel.ts";
import { well } from "./well.ts";

const Exhibit = ({ children }: { readonly children: ReactNode }) => (
  <div className={cn(well, "mx-chat-gutter mb-4")}>{children}</div>
);

const statusOf = ({ checks, notChecked }: ChatResult): { tone: StatusTone; label: string } => {
  if (checks.some(({ outcome }) => outcome === "failed")) return { tone: "danger", label: "A check failed" };
  if (checks.length === 0) return { tone: "neutral", label: "Not checked" };
  return notChecked.length === 0 && checks.every(({ outcome }) => outcome === "passed")
    ? { tone: "success", label: "Checks passed" }
    : { tone: "warning", label: "Partly checked" };
};

const OUTCOMES = {
  passed: { icon: Tick02Icon, color: "text-success", label: null, spoken: "Passed:" },
  failed: { icon: Cancel01Icon, color: "text-danger", label: "Failed", spoken: null },
  expectedError: { icon: Alert02Icon, color: "text-subtle", label: "Error expected", spoken: null },
};

interface CheckProps {
  readonly id: string;
  readonly check: ResultCheck;
}

const TechnicalDetails = ({ id, check: { command, output } }: CheckProps) => (
  <Collapsible.Root {...useTranscriptPanel(`${id}-details`)}>
    <Collapsible.Summary className="-ml-1.5 text-sm text-subtle">Technical details</Collapsible.Summary>
    <Collapsible.Panel>
      <pre
        className={cn(
          well,
          "mt-1 max-h-64 overflow-y-auto px-3 py-2 font-mono text-sm wrap-anywhere whitespace-pre-wrap text-subtle select-text",
        )}
      >
        <span className="text-subtlest">$ {command}</span>
        {"\n"}
        {output === "" ? "No output" : output}
      </pre>
      <p className="mt-1.5 text-xs text-subtlest">Recorded by Starlight</p>
    </Collapsible.Panel>
  </Collapsible.Root>
);

const Check = ({ id, check }: CheckProps) => {
  const { icon, color, label, spoken } = OUTCOMES[check.outcome];
  return (
    <Collapsible.Root {...useTranscriptPanel(id)}>
      <Collapsible.Trigger className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left select-none focus-ring hover:bg-neutral-subtle-hovered">
        <Icon icon={icon} className={cn("mt-0.5", color)} />
        {spoken ? <span className="sr-only">{spoken}</span> : null}
        <span className="min-w-0 grow wrap-anywhere">{check.summary}</span>
        {label ? <span className={cn("shrink-0", color)}>{label}</span> : null}
        <Collapsible.Indicator className="mt-0.5" />
      </Collapsible.Trigger>
      <Collapsible.Panel>
        <div className="flex flex-col gap-1 px-2 pt-0.5 pb-2 pl-8">
          {check.explanation ? (
            <p className="text-subtle wrap-anywhere select-text">{check.explanation}</p>
          ) : null}
          <TechnicalDetails id={id} check={check} />
        </div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
};

interface Props {
  readonly id: string;
  readonly result: ChatResult;
  readonly onAnswer: ((answer: string) => void) | undefined;
}

export const ResultCard = ({ id, result, onAnswer }: Props) => {
  const { title, summary, page, picture, beforeAfter, steps, numbers, checks, notChecked, question } = result;
  const status = statusOf(result);
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="-mx-chat-gutter overflow-clip rounded-xl border border-default bg-surface-raised text-base shadow-xs"
    >
      <header className="flex flex-col items-start gap-1 px-chat-gutter pt-4 pb-3.5 chat-text select-text">
        <StatusPill tone={status.tone}>{status.label}</StatusPill>
        <h2 id={titleId} className="mt-1 text-xl font-semibold text-balance">
          {title}
        </h2>
        {summary ? <p className="text-subtle">{summary}</p> : null}
      </header>
      {page ? (
        <Exhibit>
          <ResultPage page={page} />
        </Exhibit>
      ) : null}
      {picture ? (
        <Exhibit>
          <ResultPicture picture={picture} />
        </Exhibit>
      ) : null}
      {beforeAfter ? (
        <Exhibit>
          <ResultScenes scenes={[beforeAfter.before, beforeAfter.now]} labels={["Before", "Now"]} />
        </Exhibit>
      ) : null}
      {steps?.length ? (
        <Exhibit>
          <ResultScenes scenes={steps} />
        </Exhibit>
      ) : null}
      {numbers?.length ? (
        <Exhibit>
          <ResultNumbers numbers={numbers} />
        </Exhibit>
      ) : null}
      <div className="border-t border-default px-3 py-2">
        {checks.map((check, index) => (
          <Check key={index} id={`${id}-check-${index}`} check={check} />
        ))}
        {notChecked.map((missed, index) => (
          <div key={index} className="flex items-start gap-2 px-2 py-1.5 text-subtlest">
            <Icon icon={MinusSignIcon} className="mt-0.5" />
            <span className="min-w-0 wrap-anywhere">Not checked: {missed}</span>
          </div>
        ))}
      </div>
      {question ? (
        <div
          className={cn(
            "flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-default px-chat-gutter py-3.5",
            onAnswer ? "bg-information" : "text-subtle",
          )}
        >
          <p className="min-w-0 flex-1 basis-64 chat-text">{question.text}</p>
          {onAnswer ? (
            <div className="flex flex-wrap gap-1.5">
              {question.options.map((option, index) => (
                <Button
                  key={option}
                  intent={index === 0 ? "ghost" : "secondary"}
                  className={cn(
                    index === 0 && "bg-brand-bold text-inverse highlighted:bg-brand-bold-hovered",
                  )}
                  onClick={() => onAnswer(option)}
                >
                  {option}
                </Button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
};
