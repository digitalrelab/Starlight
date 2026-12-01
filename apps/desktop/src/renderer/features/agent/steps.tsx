import { isToolUnfinished, sumLineTotals } from "@starlight/client";
import type { RenderLink } from "@starlight/markdown";
import { LineCounts } from "#renderer/features/diffs/line-counts.tsx";
import { formatCount } from "#renderer/lib/format.ts";
import { Activity, THINKING, ThinkingActivity } from "./activity.tsx";
import { useIsWaiting } from "./pending-approvals.ts";
import { StepLine, StepToggle } from "./step-line.tsx";
import { StepTimeline } from "./step-timeline.tsx";
import { countKinds, kindOf, type Step, timedSince } from "./step.ts";
import { useQuiet } from "./use-quiet.ts";

const Summary = ({ steps }: { readonly steps: ReadonlyArray<Step> }) => {
  const tools = steps.filter((step) => step._tag === "Tool");
  const [first] = tools;
  if (!first) return <StepLine look={THINKING}>Thought</StepLine>;
  const kinds = countKinds(tools);
  const edits = tools.flatMap((tool) => tool.edits ?? []);
  return (
    <StepLine look={kinds[0]?.kind ?? kindOf(first)}>
      <span className="truncate">
        {kinds.length > 0
          ? kinds.map(({ kind, count }) => formatCount(count, kind.noun)).join(", ")
          : formatCount(tools.length, "step")}
      </span>
      {edits.length > 0 ? <LineCounts {...sumLineTotals(edits)} /> : null}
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
  const unfinished = steps.filter(isToolUnfinished);
  const running = unfinished.findLast(({ runningSince }) => runningSince !== undefined) ?? unfinished.at(-1);
  if (anyRunning && !running) return <Summary steps={steps} />;
  const current = running ?? (quiet ? undefined : last);
  return current?._tag === "Tool" ? (
    <Activity waiting={waiting} look={kindOf(current)} since={timedSince(current)} />
  ) : (
    <ThinkingActivity />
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
