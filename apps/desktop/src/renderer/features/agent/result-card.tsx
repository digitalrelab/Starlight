import { Alert02Icon, Cancel01Icon, MinusSignIcon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatResult, ResultCheck } from "@starlight/client";
import { Button, cn, Collapsible, Icon } from "@starlight/ui";
import { type ReactNode, useId } from "react";
import { formatCount } from "#renderer/lib/format.ts";
import { ResultNumbers } from "./result-numbers.tsx";
import { ResultPage } from "./result-page.tsx";
import { ResultPicture } from "./result-picture.tsx";
import { ResultScenes } from "./result-scene.tsx";
import { useTranscriptPanel } from "./use-transcript-panel.ts";
import { well } from "./well.ts";

const Exhibit = ({ children }: { readonly children: ReactNode }) => (
  <div className={cn(well, "mx-5 mb-4")}>{children}</div>
);

const ROW = "flex w-full items-start gap-2 px-2 py-1.5 text-left";
const TOGGLE = cn(ROW, "rounded-md select-none focus-ring hover:bg-neutral-subtle-hovered");

const PASSED = { icon: Tick02Icon, color: "text-success" };
const FAILED = { icon: Cancel01Icon, color: "text-danger" };

const statusOf = ({ checks, notChecked }: ChatResult) => {
  const failed = checks.filter(({ outcome }) => outcome === "failed").length;
  if (failed > 0) return { ...FAILED, text: `${formatCount(failed, "check")} failed` };
  if (checks.length === 0) return { icon: Alert02Icon, color: "text-warning", text: "Not checked" };
  const passed = `${formatCount(checks.length, "check")} passed`;
  const missed = `${formatCount(notChecked.length, "thing")} not checked`;
  return { ...PASSED, text: notChecked.length === 0 ? passed : `${passed} · ${missed}` };
};

const Check = ({ check: { summary, explanation, outcome } }: { readonly check: ResultCheck }) => {
  const { icon, color } = outcome === "failed" ? FAILED : PASSED;
  return (
    <li className={ROW}>
      <Icon icon={icon} className={cn("mt-0.5", color)} />
      <span className="sr-only">{outcome === "failed" ? "Failed:" : "Passed:"}</span>
      <div className="min-w-0 wrap-anywhere select-text">
        <p>{summary}</p>
        {explanation ? <p className="text-subtle">{explanation}</p> : null}
      </div>
    </li>
  );
};

interface ProofProps {
  readonly id: string;
  readonly result: ChatResult;
}

const TechnicalDetails = ({ id, result: { checks } }: ProofProps) => (
  <Collapsible.Root {...useTranscriptPanel(`${id}-details`)}>
    <Collapsible.Trigger className={cn(TOGGLE, "pl-8 text-subtle")}>
      <span className="grow">Technical details</span>
      <Collapsible.Indicator className="mt-0.5" />
    </Collapsible.Trigger>
    <Collapsible.Panel>
      <div className="pt-1 pr-2 pb-1.5 pl-8">
        <pre
          className={cn(
            well,
            "flex max-h-64 flex-col gap-3 overflow-y-auto px-3 py-2 font-mono text-sm wrap-anywhere whitespace-pre-wrap text-subtle select-text",
          )}
        >
          {checks.map(({ command, output }, index) => (
            <span key={index}>
              <span className="text-subtlest">$ {command}</span>
              {"\n"}
              {output === "" ? "No output" : output}
            </span>
          ))}
        </pre>
      </div>
    </Collapsible.Panel>
  </Collapsible.Root>
);

const Proof = ({ id, result }: ProofProps) => {
  const { icon, color, text } = statusOf(result);
  return (
    <Collapsible.Root {...useTranscriptPanel(`${id}-proof`)} className="border-t border-default px-3 py-2">
      <Collapsible.Trigger className={TOGGLE}>
        <Icon icon={icon} className={cn("mt-0.5", color)} />
        <span className="min-w-0 grow">{text}</span>
        <Collapsible.Indicator className="mt-0.5" />
      </Collapsible.Trigger>
      <Collapsible.Panel>
        <ul>
          {result.checks.map((check, index) => (
            <Check key={index} check={check} />
          ))}
          {result.notChecked.map((missed, index) => (
            <li key={index} className={cn(ROW, "text-subtle")}>
              <Icon icon={MinusSignIcon} className="mt-0.5" />
              <span className="min-w-0 wrap-anywhere">Not checked: {missed}</span>
            </li>
          ))}
        </ul>
        {result.checks.length > 0 ? <TechnicalDetails id={id} result={result} /> : null}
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
  const { title, page, picture, beforeAfter, steps, numbers, question } = result;
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="-mx-chat-gutter overflow-clip rounded-xl border border-default bg-surface-raised text-base shadow-xs"
    >
      <h2
        id={titleId}
        className="px-5 pt-4 pb-3.5 text-xl font-semibold text-balance wrap-anywhere select-text"
      >
        {title}
      </h2>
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
      <Proof id={id} result={result} />
      {question ? (
        <div
          className={cn(
            "flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-default px-5 py-3.5",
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
