import { CommandLineIcon, PencilEdit01Icon, Search01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { MessagePart } from "@starlight/client";
import { Markdown, type RenderLink } from "@starlight/markdown";
import { cn, Collapsible } from "@starlight/ui";
import { createContext, memo, use } from "react";
import { formatCount, formatNumber } from "#renderer/lib/format.ts";
import { Activity } from "./activity.tsx";
import { FAILED, StepIcon, type StepLook, THINKING } from "./step-icon.tsx";
import { TextPart } from "./text-part.tsx";
import { useQuiet } from "./use-quiet.ts";

export type Step = Extract<MessagePart, { readonly _tag: "Thinking" | "Tool" }>;
type ToolStep = Extract<Step, { readonly _tag: "Tool" }>;

const EDITS = {
  icon: PencilEdit01Icon,
  running: "Editing…",
  one: "made an edit",
  many: (count: number) => `made ${formatNumber(count)} edits`,
};
const COMMANDS = {
  icon: CommandLineIcon,
  running: "Running a command…",
  one: "ran a command",
  many: (count: number) => `ran ${formatNumber(count)} commands`,
};
const LOOKUPS = {
  icon: Search01Icon,
  running: "Looking something up…",
  one: "looked something up",
  many: (count: number) => `looked up ${formatNumber(count)} things`,
};
const KINDS = [EDITS, COMMANDS, LOOKUPS];

const kindOf = ({ action }: ToolStep) => {
  switch (action) {
    case "Edit":
      return EDITS;
    case "Command":
      return COMMANDS;
    default:
      return LOOKUPS;
  }
};

interface Outcome {
  readonly look: StepLook;
  readonly label: string;
}

const outcomesOf = (steps: ReadonlyArray<Step>): ReadonlyArray<Outcome> => {
  const tools = steps.filter((step) => step._tag === "Tool");
  const failed = tools.filter(({ status }) => status === "failed").length;
  const done = KINDS.flatMap((kind) => {
    const count = tools.filter((tool) => tool.status === "done" && kindOf(tool) === kind).length;
    if (count === 0) return [];
    return [{ look: kind, label: count === 1 ? kind.one : kind.many(count) }];
  });
  return failed > 0 ? [...done, { look: FAILED, label: `${formatCount(failed, "step")} failed` }] : done;
};

const Summary = ({ steps }: { readonly steps: ReadonlyArray<Step> }) => {
  const outcomes = outcomesOf(steps);
  const summary = outcomes.map(({ label }) => label).join(", ") || "thought";
  return (
    <span className="flex gap-2 chat-text">
      <StepIcon look={outcomes[0]?.look ?? THINKING} />
      <span>{summary.charAt(0).toUpperCase() + summary.slice(1)}</span>
    </span>
  );
};

const isRunning = (step: Step) => step._tag === "Tool" && step.status === "running";

interface CurrentStepProps {
  readonly steps: ReadonlyArray<Step>;
  readonly waiting: boolean;
}

const CurrentStep = ({ steps, waiting }: CurrentStepProps) => {
  const last = steps.at(-1);
  const quiet = useQuiet(last);
  const current = steps.findLast(isRunning) ?? (quiet ? undefined : last);
  return <Activity waiting={waiting} look={current?._tag === "Tool" ? kindOf(current) : undefined} />;
};

interface ToolLineProps {
  readonly step: ToolStep;
  readonly renderLink: RenderLink;
}

const ToolLine = memo(({ step, renderLink }: ToolLineProps) => (
  <div className="flex gap-2 chat-text">
    <StepIcon look={step.status === "failed" ? FAILED : kindOf(step)} />
    <Markdown
      value={step.title}
      renderLink={renderLink}
      className={cn("min-w-0 chat-text", step.status === "running" && "shimmer-text")}
    />
  </div>
));

export const StepsToggle = createContext(() => {});

const openSteps = new Set<string>();

interface Props {
  readonly id: string;
  readonly steps: ReadonlyArray<Step>;
  readonly active: boolean;
  readonly waiting: boolean;
  readonly renderLink: RenderLink;
}

export const Steps = ({ id, steps, active, waiting, renderLink }: Props) => {
  const onToggle = use(StepsToggle);
  return (
    <Collapsible.Root
      defaultOpen={openSteps.has(id)}
      onOpenChange={(open) => {
        onToggle();
        if (open) openSteps.add(id);
        else openSteps.delete(id);
      }}
    >
      <Collapsible.Trigger className="flex w-fit items-center gap-1 rounded-md text-left text-subtle select-none focus-ring">
        {active || steps.some(isRunning) ? (
          <CurrentStep steps={steps} waiting={waiting} />
        ) : (
          <Summary steps={steps} />
        )}
        <Collapsible.Indicator />
      </Collapsible.Trigger>
      <Collapsible.Panel>
        <div className="mt-2 flex flex-col gap-2 border-l border-default pl-3 text-subtle">
          {steps.map((step, index) =>
            step._tag === "Tool" ? (
              <ToolLine key={step.id} step={step} renderLink={renderLink} />
            ) : (
              <div key={index} className="flex gap-2 chat-text">
                <StepIcon look={THINKING} />
                <div className="min-w-0 flex-1">
                  <TextPart
                    text={step.text}
                    streaming={active && index === steps.length - 1}
                    renderLink={renderLink}
                  />
                </div>
              </div>
            ),
          )}
        </div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
};
