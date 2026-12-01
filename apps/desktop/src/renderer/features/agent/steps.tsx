import { isToolUnfinished } from "@starlight/client";
import type { RenderLink } from "@starlight/markdown";
import { use } from "react";
import { formatCount, formatNumber } from "#renderer/lib/format.ts";
import { Activity } from "./activity.tsx";
import { useIsWaiting } from "./pending-approvals.ts";
import { StepLine, StepToggle } from "./step-line.tsx";
import { StepTimeline } from "./step-timeline.tsx";
import { kindOf, type Step, timedSince } from "./step.ts";
import { ThinkingSince } from "./thinking-since.ts";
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
  const thinkingSince = use(ThinkingSince);
  const unfinished = steps.filter(isToolUnfinished);
  const running = unfinished.findLast((step) => timedSince(step) !== null) ?? unfinished.at(-1);
  if (anyRunning && !running) return <Summary steps={steps} />;
  const current = running ?? (quiet ? undefined : last);
  return current?._tag === "Tool" ? (
    <Activity waiting={waiting} look={kindOf(current)} since={timedSince(current)} />
  ) : (
    <Activity waiting={waiting} since={thinkingSince} />
  );
};

interface Props {
  readonly id: string;
  readonly steps: ReadonlyArray<Step>;
  readonly active: boolean;
  readonly anyRunning: boolean;
  readonly renderLink: RenderLink;
}

export const Steps = ({ id, steps, active, anyRunning, renderLink }: Props) => {
  const isWaiting = useIsWaiting();
  const working = active || steps.some(isToolUnfinished);
  if (!working && steps.length === 1) {
    return <StepTimeline id={id} steps={steps} renderLink={renderLink} />;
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
      <StepTimeline
        id={id}
        steps={steps}
        active={active}
        anyRunning={anyRunning}
        renderLink={renderLink}
        className="mt-2 ml-step-indent pr-0.5 pb-0.5"
      />
    </StepToggle>
  );
};
