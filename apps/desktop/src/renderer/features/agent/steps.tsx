import { CommandLineIcon, PencilEdit01Icon, Search01Icon } from "@hugeicons-pro/core-stroke-rounded";
import type { Approval, MessagePart } from "@starlight/client";
import { Markdown, type RenderLink } from "@starlight/markdown";
import { cn, Collapsible } from "@starlight/ui";
import { createContext, memo, use } from "react";
import { formatCount, formatNumber } from "#renderer/lib/format.ts";
import { Activity, THINKING } from "./activity.tsx";
import { FAILED, WAITING } from "./status-looks.ts";
import { StepLine, type StepLook } from "./step-line.tsx";
import { TextPart } from "./text-part.tsx";
import { useQuiet } from "./use-quiet.ts";

export type Step = Extract<MessagePart, { readonly _tag: "Thinking" | "Tool" }>;
type ToolStep = Extract<Step, { readonly _tag: "Tool" }>;

const KINDS = {
  Edit: {
    icon: PencilEdit01Icon,
    running: "Editing…",
    one: "made an edit",
    many: (count: number) => `made ${formatNumber(count)} edits`,
  },
  Command: {
    icon: CommandLineIcon,
    running: "Running a command…",
    one: "ran a command",
    many: (count: number) => `ran ${formatNumber(count)} commands`,
  },
  Read: {
    icon: Search01Icon,
    running: "Looking something up…",
    one: "looked something up",
    many: (count: number) => `looked up ${formatNumber(count)} things`,
  },
};

const kindOf = ({ action = "Read" }: ToolStep) => KINDS[action];

interface Outcome {
  readonly look: StepLook;
  readonly label: string;
}

const THOUGHT: Outcome = { look: THINKING, label: "thought" };

const outcomesOf = (steps: ReadonlyArray<Step>): ReadonlyArray<Outcome> => {
  const tools = steps.filter((step) => step._tag === "Tool");
  const failed = tools.filter(({ status }) => status === "failed").length;
  const done = Object.values(KINDS).flatMap((kind) => {
    const count = tools.filter((tool) => tool.status === "done" && kindOf(tool) === kind).length;
    if (count === 0) return [];
    return [{ look: kind, label: count === 1 ? kind.one : kind.many(count) }];
  });
  return failed > 0 ? [...done, { look: FAILED, label: `${formatCount(failed, "step")} failed` }] : done;
};

const Summary = ({ steps }: { readonly steps: ReadonlyArray<Step> }) => {
  const [first = THOUGHT, ...rest] = outcomesOf(steps);
  const summary = [first, ...rest].map(({ label }) => label).join(", ");
  return (
    <StepLine as="span" look={first.look}>
      <span>{summary.charAt(0).toUpperCase() + summary.slice(1)}</span>
    </StepLine>
  );
};

export const isRunning = (part: MessagePart): part is ToolStep & { readonly status: "running" } =>
  part._tag === "Tool" && part.status === "running";

interface CurrentStepProps {
  readonly steps: ReadonlyArray<Step>;
  readonly anyRunning: boolean;
  readonly waiting: boolean;
}

const CurrentStep = ({ steps, anyRunning, waiting }: CurrentStepProps) => {
  const last = steps.at(-1);
  const quiet = useQuiet(last);
  const running = steps.findLast(isRunning);
  if (anyRunning && !running) return <Summary steps={steps} />;
  const current = running ?? (quiet ? undefined : last);
  return <Activity waiting={waiting} look={current?._tag === "Tool" ? kindOf(current) : undefined} />;
};

const lookOf = (step: ToolStep, waiting: boolean): StepLook => {
  if (waiting) return WAITING;
  return step.status === "failed" ? FAILED : kindOf(step);
};

interface ToolLineProps {
  readonly step: ToolStep;
  readonly waiting: boolean;
  readonly renderLink: RenderLink;
}

const ToolLine = memo(({ step, waiting, renderLink }: ToolLineProps) => (
  <StepLine look={lookOf(step, waiting)}>
    <Markdown
      value={step.title}
      renderLink={renderLink}
      className={cn("min-w-0", isRunning(step) && !waiting && "shimmer-text")}
    />
  </StepLine>
));

export const StepsToggle = createContext(() => {});

export const PendingApprovals = createContext<ReadonlyArray<Approval>>([]);

const openSteps = new Set<string>();

interface Props {
  readonly id: string;
  readonly steps: ReadonlyArray<Step>;
  readonly active: boolean;
  readonly anyRunning: boolean;
  readonly renderLink: RenderLink;
}

export const Steps = ({ id, steps, active, anyRunning, renderLink }: Props) => {
  const onToggle = use(StepsToggle);
  const approvals = use(PendingApprovals);
  const isWaiting = (step: Step) => isRunning(step) && approvals.some(({ stepId }) => stepId === step.id);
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
          <CurrentStep steps={steps} anyRunning={anyRunning} waiting={steps.some(isWaiting)} />
        ) : (
          <Summary steps={steps} />
        )}
        <Collapsible.Indicator />
      </Collapsible.Trigger>
      <Collapsible.Panel>
        <div className="mt-2 flex flex-col gap-2 border-l border-default pl-3 text-subtle">
          {steps.map((step, index) =>
            step._tag === "Tool" ? (
              <ToolLine key={step.id} step={step} waiting={isWaiting(step)} renderLink={renderLink} />
            ) : (
              <StepLine key={index} look={THINKING}>
                <div className="min-w-0 flex-1">
                  <TextPart
                    text={step.text}
                    streaming={active && index === steps.length - 1}
                    renderLink={renderLink}
                  />
                </div>
              </StepLine>
            ),
          )}
        </div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
};
