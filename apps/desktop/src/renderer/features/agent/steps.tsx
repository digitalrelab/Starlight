import type { Approval } from "@starlight/client";
import type { RenderLink } from "@starlight/markdown";
import { createContext, use } from "react";
import { formatCount, formatNumber } from "#renderer/lib/format.ts";
import { Activity, THINKING } from "./activity.tsx";
import { StepLine, StepToggle } from "./step-line.tsx";
import { isRunning, kindOf, type Step } from "./step.ts";
import { TextPart } from "./text-part.tsx";
import { ToolLine } from "./tool-line.tsx";
import { useQuiet } from "./use-quiet.ts";

const Summary = ({ steps }: { readonly steps: ReadonlyArray<Step> }) => {
  const tools = steps.filter((step) => step._tag === "Tool");
  const failed = tools.filter(({ status }) => status === "failed").length;
  const [kind, ...otherKinds] = new Set(tools.map(kindOf));
  return (
    <StepLine>
      <span>{kind ? formatCount(tools.length, otherKinds.length > 0 ? "step" : kind.noun) : "Thought"}</span>
      {failed > 0 ? (
        <span className="shrink-0 text-sm text-danger">{formatNumber(failed)} failed</span>
      ) : null}
    </StepLine>
  );
};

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

export const PendingApprovals = createContext<ReadonlyArray<Approval>>([]);

interface Props {
  readonly id: string;
  readonly steps: ReadonlyArray<Step>;
  readonly active: boolean;
  readonly anyRunning: boolean;
  readonly renderLink: RenderLink;
}

export const Steps = ({ id, steps, active, anyRunning, renderLink }: Props) => {
  const approvals = use(PendingApprovals);
  const isWaiting = (step: Step) => isRunning(step) && approvals.some(({ stepId }) => stepId === step.id);
  const working = active || steps.some(isRunning);
  const [first] = steps;
  if (!working && steps.length === 1 && first?._tag === "Tool") {
    return <ToolLine step={first} waiting={false} renderLink={renderLink} />;
  }
  return (
    <StepToggle
      id={id}
      showsArrowWhenOpen
      line={
        working ? (
          <CurrentStep steps={steps} anyRunning={anyRunning} waiting={steps.some(isWaiting)} />
        ) : (
          <Summary steps={steps} />
        )
      }
    >
      <ol className="mt-2 ml-step-indent pr-0.5 pb-0.5">
        {steps.map((step, index) => (
          <li key={step._tag === "Tool" ? step.id : index} className="timeline-item chat-text">
            {step._tag === "Tool" ? (
              <ToolLine step={step} waiting={isWaiting(step)} renderLink={renderLink} />
            ) : (
              <StepLine look={THINKING}>
                <div className="min-w-0 flex-1">
                  <TextPart
                    text={step.text}
                    streaming={active && index === steps.length - 1}
                    renderLink={renderLink}
                  />
                </div>
              </StepLine>
            )}
          </li>
        ))}
      </ol>
    </StepToggle>
  );
};
