import { Alert02Icon, Cancel01Icon, MinusSignIcon, Tick02Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { ChatResult, ResultCheck } from "@starlight/client";
import { Button, cn, Collapsible, Icon } from "@starlight/ui";
import type { ReactNode } from "react";
import { formatNumber } from "#renderer/lib/format.ts";
import { ResultPage } from "./result-page.tsx";
import { useTranscriptPanel } from "./use-transcript-panel.ts";
import { well } from "./well.ts";

const Exhibit = ({ children }: { readonly children: ReactNode }) => (
  <div className={cn(well, "mx-chat-gutter mb-4")}>{children}</div>
);

interface SideProps {
  readonly label: string;
  readonly side: NonNullable<ChatResult["beforeAfter"]>["now"];
}

const Side = ({ label, side: { title, detail } }: SideProps) => (
  <div className="flex min-w-0 flex-1 basis-56 flex-col gap-3 bg-surface-sunken p-4">
    <span className="text-sm text-subtlest">{label}</span>
    <div className="flex grow flex-col rounded-md border border-default bg-surface-raised px-3 py-2.5 wrap-anywhere">
      <span>{title}</span>
      {detail ? <span className="text-subtle">{detail}</span> : null}
    </div>
  </div>
);

const Numbers = ({ numbers }: { readonly numbers: NonNullable<ChatResult["numbers"]> }) => {
  const largest = Math.max(...numbers.map(({ value }) => Math.abs(value)));
  return (
    <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2.5 p-4 tabular-nums">
      {numbers.map(({ label, value, unit }, index) => (
        <div key={index} className="contents">
          <dt className="text-subtle">{label}</dt>
          <dd
            aria-hidden
            className="h-2 min-w-px rounded-xs bg-neutral-bold"
            style={{ width: `${largest === 0 ? 0 : (Math.abs(value) / largest) * 100}%` }}
          />
          <dd className="font-medium">
            {formatNumber(value)} {unit}
          </dd>
        </div>
      ))}
    </dl>
  );
};

const OUTCOMES = {
  passed: { icon: Tick02Icon, color: "text-subtle", label: null },
  failed: { icon: Cancel01Icon, color: "text-danger", label: "Failed" },
  expectedError: { icon: Alert02Icon, color: "text-subtle", label: "Error expected" },
};

interface CheckProps {
  readonly id: string;
  readonly check: ResultCheck;
}

const Check = ({ id, check: { summary, command, output, outcome } }: CheckProps) => {
  const { icon, color, label } = OUTCOMES[outcome];
  const panel = useTranscriptPanel(id);
  return (
    <Collapsible.Root {...panel}>
      <Collapsible.Trigger className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left select-none focus-ring hover:bg-neutral-subtle-hovered">
        <Icon icon={icon} className={cn("mt-0.5", color)} />
        <span className="min-w-0 grow wrap-anywhere">{summary}</span>
        {label ? <span className={cn("shrink-0", color)}>{label}</span> : null}
        <Collapsible.Indicator className="mt-0.5" />
      </Collapsible.Trigger>
      <Collapsible.Panel>
        <pre
          className={cn(
            well,
            "mx-2 my-1 ml-8 max-h-64 overflow-y-auto px-3 py-2 font-mono text-sm wrap-anywhere whitespace-pre-wrap text-subtle select-text",
          )}
        >
          <span className="text-subtlest">$ {command}</span>
          {"\n"}
          {output === "" ? "No output" : output}
        </pre>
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
  const { title, summary, page, beforeAfter, numbers, checks, notChecked, question } = result;
  return (
    <section className="-mx-chat-gutter overflow-clip rounded-xl border border-default bg-surface-raised text-base shadow-xs">
      <header className="px-chat-gutter pt-4 pb-3.5 chat-text select-text">
        <h2 className="font-semibold text-balance">{title}</h2>
        {summary ? <p className="text-subtle">{summary}</p> : null}
      </header>
      {page ? (
        <Exhibit>
          <ResultPage page={page} />
        </Exhibit>
      ) : null}
      {beforeAfter ? (
        <Exhibit>
          <div className="flex flex-wrap gap-px bg-neutral">
            <Side label="Before" side={beforeAfter.before} />
            <Side label="Now" side={beforeAfter.now} />
          </div>
        </Exhibit>
      ) : null}
      {numbers?.length ? (
        <Exhibit>
          <Numbers numbers={numbers} />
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
